import { db } from "@/lib/db/dexie";
import { newId, nowIso } from "@/lib/utils";
import type { SyncedTableName, TableRowMap, UUID } from "@/types/db";

/**
 * Punto único de escritura para datos del usuario. Cada operación sella los
 * timestamps y registra la fila en `sync_queue` dentro de la misma transacción,
 * así ningún cambio offline se pierde para la sincronización (Fase 4).
 *
 * Las lecturas van directas contra `db` (p. ej. con `useLiveQuery`).
 */

type ManagedField = "id" | "user_id" | "created_at" | "updated_at" | "deleted_at";

/** Datos para crear una fila; `id` y `created_at` son opcionales. */
export type NewRow<T extends SyncedTableName> = Omit<TableRowMap[T], ManagedField> &
  Partial<Pick<TableRowMap[T], "id" | "created_at">>;

export type RowPatch<T extends SyncedTableName> = Partial<Omit<TableRowMap[T], ManagedField>>;

function tableOf<T extends SyncedTableName>(name: T) {
  return db.table<TableRowMap[T], UUID>(name);
}

export async function insertRow<T extends SyncedTableName>(
  name: T,
  data: NewRow<T>,
): Promise<TableRowMap[T]> {
  const now = nowIso();
  const row = {
    ...data,
    id: data.id ?? newId(),
    user_id: null,
    created_at: data.created_at ?? now,
    updated_at: now,
    deleted_at: null,
  } as TableRowMap[T];

  const table = tableOf(name);
  await db.transaction("rw", [table, db.sync_queue], async () => {
    await table.add(row);
    await db.sync_queue.put({ table: name, row_id: row.id, queued_at: now });
  });
  return row;
}

/** Inserción en bloque (una sola transacción). */
export async function insertRows<T extends SyncedTableName>(
  name: T,
  items: NewRow<T>[],
): Promise<TableRowMap[T][]> {
  if (items.length === 0) return [];
  const now = nowIso();
  const rows = items.map(
    (data) =>
      ({
        ...data,
        id: data.id ?? newId(),
        user_id: null,
        created_at: data.created_at ?? now,
        updated_at: now,
        deleted_at: null,
      }) as TableRowMap[T],
  );

  const table = tableOf(name);
  await db.transaction("rw", [table, db.sync_queue], async () => {
    await table.bulkAdd(rows);
    await db.sync_queue.bulkPut(rows.map((row) => ({ table: name, row_id: row.id, queued_at: now })));
  });
  return rows;
}

export async function updateRow<T extends SyncedTableName>(
  name: T,
  id: UUID,
  patch: RowPatch<T>,
): Promise<TableRowMap[T]> {
  const now = nowIso();
  const table = tableOf(name);
  return db.transaction("rw", [table, db.sync_queue], async () => {
    const current = await table.get(id);
    if (!current) throw new Error(`[repo] ${name}/${id} no existe`);
    const next: TableRowMap[T] = { ...current, ...patch, updated_at: now };
    await table.put(next);
    await db.sync_queue.put({ table: name, row_id: id, queued_at: now });
    return next;
  });
}

/** Borrado lógico: la fila se conserva con `deleted_at` para propagar la eliminación. */
export async function softDeleteRow(name: SyncedTableName, id: UUID): Promise<void> {
  const now = nowIso();
  const table = tableOf(name);
  await db.transaction("rw", [table, db.sync_queue], async () => {
    const changed = await table.update(id, { deleted_at: now, updated_at: now });
    if (changed) await db.sync_queue.put({ table: name, row_id: id, queued_at: now });
  });
}

/** Borrado lógico en bloque. */
export async function softDeleteRows(name: SyncedTableName, ids: UUID[]): Promise<void> {
  if (ids.length === 0) return;
  const now = nowIso();
  const table = tableOf(name);
  await db.transaction("rw", [table, db.sync_queue], async () => {
    for (const id of ids) {
      const changed = await table.update(id, { deleted_at: now, updated_at: now });
      if (changed) await db.sync_queue.put({ table: name, row_id: id, queued_at: now });
    }
  });
}

/** Filtro para lecturas: descarta filas con borrado lógico. */
export function alive<T extends { deleted_at: string | null }>(row: T | undefined | null): row is T {
  return row != null && !row.deleted_at;
}
