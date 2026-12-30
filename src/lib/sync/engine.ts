"use client";

import Dexie from "dexie";
import type { SupabaseClient } from "@supabase/supabase-js";
import { db } from "@/lib/db/dexie";
import { updateRow } from "@/lib/db/repo";
import { ensureSeeded } from "@/lib/db/seed";
import { IMAGE_CACHE_SECONDS, STORAGE_BUCKET } from "@/lib/gym/exercises";
import { SEEN_LEVELS_KEY, levelMapFromLedger } from "@/lib/rpg/levels";
import { refreshProfile } from "@/lib/rpg/xp";
import { getSupabase } from "@/lib/supabase/client";
import { getSyncState, setSyncState } from "@/lib/sync/status";
import { newId, nowIso } from "@/lib/utils";
import type { Profile, SyncedTableName, TableRowMap, UUID } from "@/types/db";

/*
 * Sincronización bidireccional IndexedDB ↔ Supabase (spec Fase 4).
 *
 *  1. Push: recorre `sync_queue` en orden padre → hijo (Postgres tiene FKs) y
 *     hace upsert por `id` del estado actual de cada fila, con `user_id` de la
 *     sesión. La entrada de la cola solo se borra si nadie la volvió a encolar
 *     mientras tanto (mismo `queued_at`).
 *  2. Pull: por tabla, filas con `updated_at` posterior al cursor guardado en
 *     `meta` (`sync_cursor:<tabla>`), paginadas por (updated_at, id). Las filas
 *     con cambios locales pendientes se saltan: gana lo local hasta subirlo.
 *
 * Resolución de conflictos: last-write-wins a nivel de fila. Suficiente para
 * una app de un solo usuario con varios dispositivos.
 */

/** Orden padre → hijo para respetar las FKs de Postgres. */
export const SYNC_TABLES: readonly SyncedTableName[] = [
  "profiles",
  "body_weights",
  "journal_entries",
  "exercises",
  "side_quest_catalog",
  "workout_templates",
  "template_exercises",
  "workout_sessions",
  "workout_sets",
  "habits",
  "habit_logs",
  "daily_side_quests",
  "xp_ledger",
];

/**
 * Clave para el upsert. El catálogo base usa los mismos ids en todas las
 * cuentas: en esas tablas la clave de Postgres es (user_id, id).
 */
const CONFLICT_KEY: Partial<Record<SyncedTableName, string>> = {
  exercises: "user_id,id",
  side_quest_catalog: "user_id,id",
};

/** Columnas `numeric` (PostgREST puede devolverlas como texto). */
const NUMERIC_COLUMNS: Partial<Record<SyncedTableName, readonly string[]>> = {
  template_exercises: ["weight_increment"],
  workout_sessions: ["total_volume"],
  workout_sets: ["weight", "estimated_1rm"],
  habits: ["target_value", "quick_increments"],
  habit_logs: ["current_value"],
  body_weights: ["weight_kg"],
};

const TIMESTAMP_COLUMNS = ["created_at", "updated_at", "deleted_at", "started_at", "finished_at", "completed_at"];

const PUSH_CHUNK = 200;
const PULL_PAGE = 1000;
/** Se vuelve a pedir un margen hacia atrás por si una transacción lenta confirmó tarde. */
const PULL_OVERLAP_MS = 60_000;

export const USER_KEY = "sync_user";
/** Cuenta (user id) para la que el usuario aprobó combinar los datos de este dispositivo. */
const MERGE_APPROVED_KEY = "sync_merge_approved";
const LAST_SYNC_KEY = "sync_last_at";
const cursorKey = (table: SyncedTableName) => `sync_cursor:${table}`;

const DEFAULT_USERNAME = "Aventurero";

type Row = Record<string, unknown> & { id: UUID };

class NetworkError extends Error {}

// ---------------------------------------------------------------------------
// Normalización
// ---------------------------------------------------------------------------

/** "2026-12-04T10:00:00.123456+00:00" → "2026-12-04T10:00:00.123Z" */
function normalizeTimestamp(value: string): string {
  const date = new Date(value.replace(/(\.\d{3})\d+/, "$1"));
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function normalizeRow<T extends SyncedTableName>(table: T, raw: Row): TableRowMap[T] {
  const row: Record<string, unknown> = { ...raw };
  for (const column of TIMESTAMP_COLUMNS) {
    const value = row[column];
    if (typeof value === "string") row[column] = normalizeTimestamp(value);
  }
  for (const column of NUMERIC_COLUMNS[table] ?? []) {
    const value = row[column];
    if (typeof value === "string") row[column] = Number(value);
    else if (Array.isArray(value)) row[column] = value.map((v) => (typeof v === "string" ? Number(v) : v));
  }
  return row as unknown as TableRowMap[T];
}

function isNetworkFailure(status: number, message?: string): boolean {
  return status === 0 || /fetch|network|load failed/i.test(message ?? "");
}

/** La tabla aún no existe en Supabase (esquema sin actualizar tras añadir una tabla). */
function isMissingTable(error: { code?: string } | null | undefined): boolean {
  return error?.code === "PGRST205" || error?.code === "42P01";
}

function missingTableMessage(table: SyncedTableName): string {
  return `Falta la tabla «${table}» en Supabase: vuelve a ejecutar supabase/schema.sql en el SQL Editor.`;
}

/** Columna nueva que aún no existe en Supabase (esquema sin actualizar). */
function isMissingColumn(error: { code?: string } | null | undefined): boolean {
  return error?.code === "PGRST204" || error?.code === "42703";
}

function rejectionMessage(table: SyncedTableName, error: { code?: string; message: string }): string {
  if (isMissingTable(error)) return missingTableMessage(table);
  if (isMissingColumn(error)) {
    return `Falta una columna nueva en «${table}» en Supabase: vuelve a ejecutar supabase/schema.sql en el SQL Editor.`;
  }
  return `${table}: ${error.message}`;
}

// ---------------------------------------------------------------------------
// Cursor
// ---------------------------------------------------------------------------

interface Cursor {
  /** updated_at tal cual lo devuelve el servidor (precisión de µs). */
  ts: string;
  id: UUID;
}

async function readCursor(table: SyncedTableName): Promise<Cursor | null> {
  const value = (await db.meta.get(cursorKey(table)))?.value;
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as Cursor;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Push
// ---------------------------------------------------------------------------

async function upsert(supabase: SupabaseClient, table: SyncedTableName, rows: Row[], ignoreDuplicates = false) {
  const { error, status } = await supabase.from(table).upsert(rows, {
    onConflict: CONFLICT_KEY[table] ?? "id",
    ignoreDuplicates,
  });
  if (error && isNetworkFailure(status, error.message)) throw new NetworkError(error.message);
  return error;
}

/** Borra de la cola las entradas subidas, salvo las re-encoladas durante el push. */
async function settleQueue(table: SyncedTableName, entries: { row_id: UUID; queued_at: string }[]) {
  if (entries.length === 0) return;
  await db.transaction("rw", db.sync_queue, async () => {
    const current = await db.sync_queue.bulkGet(entries.map((e) => [table, e.row_id] as [SyncedTableName, UUID]));
    const done = entries.filter((e, i) => current[i]?.queued_at === e.queued_at);
    await db.sync_queue.bulkDelete(done.map((e) => [table, e.row_id] as [SyncedTableName, UUID]));
  });
}

interface PushOutcome {
  pushed: number;
  rejected: number;
  lastError: string | null;
}

async function pushTable(supabase: SupabaseClient, table: SyncedTableName, userId: UUID): Promise<PushOutcome> {
  const outcome: PushOutcome = { pushed: 0, rejected: 0, lastError: null };
  const entries = await db.sync_queue
    .where("[table+row_id]")
    .between([table, Dexie.minKey], [table, Dexie.maxKey])
    .toArray();

  for (let start = 0; start < entries.length; start += PUSH_CHUNK) {
    const chunk = entries.slice(start, start + PUSH_CHUNK);
    const rows = await db.table<Row, UUID>(table).bulkGet(chunk.map((e) => e.row_id));

    // Entradas huérfanas (la fila ya no existe en local): nada que subir.
    const orphans = chunk.filter((_, i) => !rows[i]);
    const live = chunk.flatMap((entry, i) => {
      const row = rows[i];
      return row ? [{ entry, row: { ...row, user_id: userId } }] : [];
    });

    const error = live.length > 0 ? await upsert(supabase, table, live.map((l) => l.row)) : null;
    if (!error) {
      await settleQueue(table, [...orphans, ...live.map((l) => l.entry)]);
      outcome.pushed += live.length;
      continue;
    }

    // Un rechazo (CHECK, FK, RLS…) no debe bloquear al resto: se reintenta fila a fila.
    await settleQueue(table, orphans);
    const accepted: typeof chunk = [];
    for (const { entry, row } of live) {
      const rowError = await upsert(supabase, table, [row]);
      if (rowError) {
        outcome.rejected++;
        outcome.lastError = rejectionMessage(table, rowError);
        console.warn("[sync] Fila rechazada", table, row.id, rowError);
      } else {
        accepted.push(entry);
      }
    }
    await settleQueue(table, accepted);
    outcome.pushed += accepted.length;
  }
  return outcome;
}

// ---------------------------------------------------------------------------
// Pull
// ---------------------------------------------------------------------------

async function applyPulled(table: SyncedTableName, raws: Row[], cursor: Cursor): Promise<number> {
  const target = db.table<TableRowMap[SyncedTableName], UUID>(table);
  return db.transaction("rw", [target, db.sync_queue, db.meta], async () => {
    const ids = raws.map((r) => r.id);
    const pendingKeys = await db.sync_queue
      .where("[table+row_id]")
      .anyOf(ids.map((id) => [table, id]))
      .primaryKeys();
    const pending = new Set(pendingKeys.map((key) => key[1]));
    const existing = await target.bulkGet(ids);

    const changed = raws.flatMap((raw, i) => {
      if (pending.has(raw.id)) return [];
      const row = normalizeRow(table, raw);
      const local = existing[i];
      if (local && local.updated_at === row.updated_at && local.deleted_at === row.deleted_at) return [];
      return [row];
    });
    if (changed.length > 0) await target.bulkPut(changed);
    await db.meta.put({ key: cursorKey(table), value: JSON.stringify(cursor) });

    // XP llegada de otro dispositivo: se da por vista para no celebrar
    // subidas de nivel que no ocurrieron aquí.
    if (table === "xp_ledger" && changed.length > 0) {
      const levels = levelMapFromLedger(await db.xp_ledger.toArray());
      await db.meta.put({ key: SEEN_LEVELS_KEY, value: JSON.stringify(levels) });
    }
    return changed.length;
  });
}

function quote(value: string): string {
  return `"${value.replaceAll('"', '\\"')}"`;
}

/** Filas aplicadas, o `null` si la tabla no existe en el servidor (se omite sin bloquear al resto). */
async function pullTable(supabase: SupabaseClient, table: SyncedTableName): Promise<number | null> {
  let cursor = await readCursor(table);
  let applied = 0;
  let first = true;

  for (;;) {
    let query = supabase
      .from(table)
      .select("*")
      .order("updated_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(PULL_PAGE);

    if (cursor && first) {
      const since = new Date(Date.parse(normalizeTimestamp(cursor.ts)) - PULL_OVERLAP_MS).toISOString();
      query = query.gte("updated_at", since);
    } else if (cursor) {
      query = query.or(`updated_at.gt.${quote(cursor.ts)},and(updated_at.eq.${quote(cursor.ts)},id.gt.${cursor.id})`);
    }
    first = false;

    const { data, error, status } = await query;
    if (error) {
      if (isNetworkFailure(status, error.message)) throw new NetworkError(error.message);
      if (isMissingTable(error)) {
        console.warn("[sync]", missingTableMessage(table));
        return null;
      }
      throw new Error(`${table}: ${error.message}`);
    }
    const rows = (data ?? []) as Row[];
    if (rows.length === 0) break;

    const last = rows[rows.length - 1];
    cursor = { ts: String(last.updated_at), id: last.id };
    applied += await applyPulled(table, rows, cursor);
    if (rows.length < PULL_PAGE) break;
  }
  return applied;
}

// ---------------------------------------------------------------------------
// Primer enlace de esta base local con una cuenta
// ---------------------------------------------------------------------------

/**
 * - Adopta el perfil que el servidor creó en el alta (trigger
 *   `handle_new_user`); el local, que nunca llegó al servidor, se descarta
 *   conservando el nombre, el avatar y el «sin gym» si el usuario los eligió.
 * - Garantiza que el catálogo base exista en el servidor (por si `seed.sql` se
 *   ejecutó después del alta): sin él fallarían las FKs de rutinas y series.
 */
async function bootstrap(supabase: SupabaseClient, userId: UUID): Promise<void> {
  const { data: remoteRaw, error, status } = await supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) {
    if (isNetworkFailure(status, error.message)) throw new NetworkError(error.message);
    throw new Error(`profiles: ${error.message}`);
  }

  if (remoteRaw) {
    const remote = normalizeRow("profiles", remoteRaw as Row) as Profile;
    let username: string | null = null;
    let avatar: string | null = null;
    let withoutGym = false;
    await db.transaction("rw", [db.profiles, db.sync_queue], async () => {
      for (const local of await db.profiles.toArray()) {
        if (local.id === remote.id) continue;
        if (!local.deleted_at && local.username !== DEFAULT_USERNAME) username ??= local.username;
        if (!local.deleted_at && local.avatar_url) avatar ??= local.avatar_url;
        if (!local.deleted_at && local.gym_enabled === false) withoutGym = true;
        await db.profiles.delete(local.id);
        await db.sync_queue.delete(["profiles", local.id]);
      }
      if (!(await db.profiles.get(remote.id))) await db.profiles.put(remote);
    });
    const patch: Partial<Profile> = {};
    if (username && username !== remote.username) patch.username = username;
    if (avatar && !remote.avatar_url) patch.avatar_url = avatar;
    if (withoutGym && remote.gym_enabled !== false) patch.gym_enabled = false;
    if (Object.keys(patch).length > 0) await updateRow("profiles", remote.id, patch);
  }

  const catalog: [SyncedTableName, Row[]][] = [
    ["exercises", (await db.exercises.filter((e) => !e.is_custom).toArray()) as unknown as Row[]],
    ["side_quest_catalog", (await db.side_quest_catalog.toArray()) as unknown as Row[]],
  ];
  for (const [table, rows] of catalog) {
    for (let start = 0; start < rows.length; start += PUSH_CHUNK) {
      const chunk = rows.slice(start, start + PUSH_CHUNK).map((row) => ({ ...row, user_id: userId }));
      const upsertError = await upsert(supabase, table, chunk, true);
      if (upsertError) console.warn("[sync] No se pudo asegurar el catálogo base", table, upsertError);
    }
  }

  await db.transaction("rw", db.meta, async () => {
    await db.meta.bulkDelete(SYNC_TABLES.map(cursorKey));
    await db.meta.put({ key: USER_KEY, value: userId });
  });
}

/** Imágenes guardadas offline como data URL → Supabase Storage antes del push. */
async function uploadLocalImages(supabase: SupabaseClient, userId: UUID): Promise<void> {
  const pending = await db.exercises.filter((e) => !e.deleted_at && !!e.image_url?.startsWith("data:")).toArray();
  for (const exercise of pending) {
    try {
      const blob = await (await fetch(exercise.image_url as string)).blob();
      const path = `${userId}/${newId()}.jpg`;
      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, blob, { contentType: blob.type || "image/jpeg", cacheControl: IMAGE_CACHE_SECONDS });
      if (error) {
        console.warn("[sync] No se pudo subir la imagen", exercise.id, error);
        continue;
      }
      const url = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl;
      await updateRow("exercises", exercise.id, { image_url: url });
    } catch (error) {
      console.warn("[sync] No se pudo subir la imagen", exercise.id, error);
    }
  }
}

// ---------------------------------------------------------------------------
// Primer enlace
// ---------------------------------------------------------------------------

/** Tablas que delatan que alguien ya usaba Prime (no se cuentan catálogo, perfil ni misiones del día). */
export const USER_DATA_TABLES: SyncedTableName[] = [
  "habits",
  "habit_logs",
  "workout_templates",
  "workout_sessions",
  "body_weights",
  "journal_entries",
];

async function hasLocalUserData(): Promise<boolean> {
  const tables = new Set<string>(USER_DATA_TABLES);
  return (await db.sync_queue.filter((entry) => tables.has(entry.table)).count()) > 0;
}

async function hasRemoteUserData(supabase: SupabaseClient, userId: UUID): Promise<boolean> {
  for (const table of USER_DATA_TABLES) {
    const { data, error, status } = await supabase
      .from(table)
      .select("id")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .limit(1);
    if (error) {
      if (isNetworkFailure(status, error.message)) throw new NetworkError(error.message);
      if (isMissingTable(error)) continue;
      throw new Error(`${table}: ${error.message}`);
    }
    if ((data?.length ?? 0) > 0) return true;
  }
  return false;
}

/**
 * Antes del primer enlace: si este dispositivo y la cuenta tienen datos, no se
 * mezclan sin preguntar (el mismo hábito creado en los dos acabaría repetido).
 */
async function needsMergeChoice(supabase: SupabaseClient, userId: UUID): Promise<boolean> {
  if ((await db.meta.get(MERGE_APPROVED_KEY))?.value === userId) return false;
  return (await hasLocalUserData()) && (await hasRemoteUserData(supabase, userId));
}

/** El usuario elige combinar lo de este dispositivo con lo de la cuenta. */
export async function approveMerge(): Promise<void> {
  const { userId } = getSyncState();
  if (!userId) return;
  await db.meta.put({ key: MERGE_APPROVED_KEY, value: userId });
  await requestSync();
}

// ---------------------------------------------------------------------------
// Ciclo completo
// ---------------------------------------------------------------------------

async function syncOnce(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    setSyncState({ phase: "disabled" });
    return;
  }

  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session) {
    setSyncState({ phase: "signed_out", userId: null, email: null, error: null });
    return;
  }
  const userId = session.user.id;
  setSyncState({ userId, email: session.user.email ?? null });

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setSyncState({ phase: "offline" });
    return;
  }

  await ensureSeeded();
  const owner = (await db.meta.get(USER_KEY))?.value;
  if (typeof owner === "string" && owner !== userId) {
    setSyncState({
      phase: "blocked",
      error: "Los datos de este dispositivo pertenecen a otra cuenta. Cierra sesión o borra los datos locales.",
    });
    return;
  }

  setSyncState({ phase: "syncing", error: null });
  try {
    if (owner !== userId) {
      if (await needsMergeChoice(supabase, userId)) {
        setSyncState({ phase: "needs_choice" });
        return;
      }
      await bootstrap(supabase, userId);
    }
    await uploadLocalImages(supabase, userId);

    let rejected = 0;
    let lastError: string | null = null;
    for (const table of SYNC_TABLES) {
      const outcome = await pushTable(supabase, table, userId);
      rejected += outcome.rejected;
      lastError = outcome.lastError ?? lastError;
    }

    let pulled = 0;
    let missing: SyncedTableName | null = null;
    for (const table of SYNC_TABLES) {
      const applied = await pullTable(supabase, table);
      if (applied === null) missing = table;
      else pulled += applied;
    }
    if (pulled > 0) await refreshProfile();

    const at = nowIso();
    await db.meta.put({ key: LAST_SYNC_KEY, value: at });
    const problem = missing
      ? missingTableMessage(missing)
      : rejected > 0
        ? `El servidor rechazó ${rejected} cambio(s). ${lastError ?? ""}`.trim()
        : null;
    setSyncState({ phase: problem ? "error" : "idle", lastSyncAt: at, rejected, error: problem });
  } catch (error) {
    if (error instanceof NetworkError) {
      setSyncState({ phase: "offline", error: null });
      return;
    }
    console.error("[sync]", error);
    setSyncState({ phase: "error", error: error instanceof Error ? error.message : String(error) });
  }
}

let running: Promise<void> | null = null;
let again = false;

/**
 * Pide una sincronización. Si ya hay una en curso, se encadena otra al
 * terminar (los cambios hechos durante el push se suben en la siguiente).
 */
export function requestSync(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await syncOnce();
      } while (again);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Recupera la hora de la última sync al arrancar. */
export async function loadSyncMeta(): Promise<void> {
  const last = (await db.meta.get(LAST_SYNC_KEY))?.value;
  if (typeof last === "string" && !getSyncState().lastSyncAt) setSyncState({ lastSyncAt: last });
}

/**
 * Borra toda la base local (incluidos cambios sin subir) y recarga. Para
 * desbloquear el estado `blocked`, empezar de cero o tras borrar la cuenta.
 */
export async function resetLocalDatabase(goTo?: string): Promise<void> {
  db.close();
  await Dexie.delete(db.name);
  if (goTo) window.location.replace(goTo);
  else window.location.reload();
}
