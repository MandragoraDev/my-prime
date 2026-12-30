import { db } from "@/lib/db/dexie";
import { alive, updateRow } from "@/lib/db/repo";
import { setGymEnabled } from "@/lib/gym/preference";
import { createExampleRoutines } from "@/lib/gym/templates";
import { createHabit, type HabitDraft } from "@/lib/habits/actions";
import { serialize } from "@/lib/lock";
import { hasStoredSession } from "@/lib/sync/auth";
import { USER_DATA_TABLES, USER_KEY } from "@/lib/sync/engine";

const WELCOME_SEEN_KEY = "welcome_seen";
/** Primeros pasos pendientes: sigue marcado si se cierra la app a medias. */
const SETUP_PENDING_KEY = "setup_pending";
/** Avisa a la bienvenida de que se acaba de borrar la cuenta (la página se recarga). */
export const ACCOUNT_DELETED_FLAG = "prime-account-deleted";

/** Lo que la app encola sola al arrancar no cuenta como uso. */
const AUTOMATIC_TABLES = new Set(["profiles", "daily_side_quests"]);

export type WelcomeStage = "welcome" | "setup" | null;

export async function welcomeStage(): Promise<WelcomeStage> {
  if (await db.meta.get(SETUP_PENDING_KEY)) return "setup";
  return (await isFirstUse()) ? "welcome" : null;
}

/** Primer uso: sin sesión, sin cuenta enlazada y sin nada registrado en este dispositivo. */
async function isFirstUse(): Promise<boolean> {
  if (hasStoredSession()) return false;
  if (await db.meta.get(WELCOME_SEEN_KEY)) return false;
  if (await db.meta.get(USER_KEY)) return false;
  for (const table of USER_DATA_TABLES) {
    if ((await db.table(table).count()) > 0) return false;
  }
  return (await db.sync_queue.filter((entry) => !AUTOMATIC_TABLES.has(entry.table)).count()) === 0;
}

/** Cierra la bienvenida. `setup`: quien empieza de cero pasa a los primeros pasos. */
export async function dismissWelcome({ setup }: { setup: boolean }): Promise<void> {
  await db.meta.bulkPut([
    { key: WELCOME_SEEN_KEY, value: true },
    ...(setup ? [{ key: SETUP_PENDING_KEY, value: true }] : []),
  ]);
}

export interface SetupChoices {
  username: string;
  gym: boolean;
  exampleRoutines: boolean;
  habits: HabitDraft[];
}

/** Guarda lo elegido en los primeros pasos. Si falla a medias, repetirlo no duplica nada. */
export function completeSetup({ username, gym, exampleRoutines, habits }: SetupChoices): Promise<void> {
  return serialize("setup", async () => {
    if (!(await db.meta.get(SETUP_PENDING_KEY))) return;

    const name = username.trim().slice(0, 40);
    if (name) {
      // En una transacción: la primera sync puede estar cambiando el perfil local por el de la cuenta.
      await db.transaction("rw", [db.profiles, db.sync_queue], async () => {
        const profile = await db.profiles.filter(alive).first();
        if (profile) await updateRow("profiles", profile.id, { username: name });
      });
    }
    await setGymEnabled(gym);
    if (gym && exampleRoutines && (await db.workout_templates.filter(alive).count()) === 0) await createExampleRoutines();

    const existing = new Set((await db.habits.filter(alive).toArray()).map((h) => h.name));
    for (const habit of habits) {
      if (!existing.has(habit.name)) await createHabit(habit);
    }
    await db.meta.delete(SETUP_PENDING_KEY);
  });
}
