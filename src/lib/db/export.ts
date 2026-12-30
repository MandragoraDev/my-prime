import { db } from "@/lib/db/dexie";
import { SYNC_TABLES } from "@/lib/sync/engine";
import { toLocalISODate } from "@/lib/utils";

/** Descarga una copia en JSON de todo lo guardado en este dispositivo. */
export async function exportLocalData(): Promise<void> {
  const tables: Record<string, unknown[]> = {};
  for (const table of SYNC_TABLES) tables[table] = await db.table(table).toArray();
  const payload = { app: "prime", format: 1, exported_at: new Date().toISOString(), tables };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `prime-${toLocalISODate()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
