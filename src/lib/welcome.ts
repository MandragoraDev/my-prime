import { db } from "@/lib/db/dexie";
import { hasStoredSession } from "@/lib/sync/auth";
import { USER_DATA_TABLES, USER_KEY } from "@/lib/sync/engine";

const WELCOME_SEEN_KEY = "welcome_seen";
/** Avisa a la bienvenida de que se acaba de borrar la cuenta (la página se recarga). */
export const ACCOUNT_DELETED_FLAG = "prime-account-deleted";

/** Lo que la app encola sola al arrancar no cuenta como uso. */
const AUTOMATIC_TABLES = new Set(["profiles", "daily_side_quests"]);

/** Primer uso: sin sesión, sin cuenta enlazada y sin nada registrado en este dispositivo. */
export async function shouldShowWelcome(): Promise<boolean> {
  if (hasStoredSession()) return false;
  if (await db.meta.get(WELCOME_SEEN_KEY)) return false;
  if (await db.meta.get(USER_KEY)) return false;
  for (const table of USER_DATA_TABLES) {
    if ((await db.table(table).count()) > 0) return false;
  }
  return (await db.sync_queue.filter((entry) => !AUTOMATIC_TABLES.has(entry.table)).count()) === 0;
}

export async function dismissWelcome(): Promise<void> {
  await db.meta.put({ key: WELCOME_SEEN_KEY, value: true });
}
