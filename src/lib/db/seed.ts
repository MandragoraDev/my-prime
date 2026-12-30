import { db } from "@/lib/db/dexie";
import { EXERCISE_SEED } from "@/lib/seed/exercises";
import { SIDE_QUEST_SEED } from "@/lib/seed/side-quests";
import { newId, nowIso } from "@/lib/utils";
import type { Exercise, Profile, SideQuest } from "@/types/db";

/** Súbelo al añadir entradas a los seeds: se insertan las nuevas sin tocar las existentes. */
export const SEED_VERSION = 1;

/**
 * Timestamp antiguo para las filas sembradas: cualquier versión que llegue del
 * servidor (p. ej. con notas fijadas editadas en otro dispositivo) será más
 * reciente y ganará al sincronizar. Las filas sembradas no pasan por la cola de
 * sync porque Supabase ya las tiene (las crea `seed_default_catalog`).
 */
export const SEED_TIMESTAMP = "2000-01-01T00:00:00.000Z";

let seeding: Promise<void> | null = null;

/** Siembra idempotente del catálogo base y del perfil local. Seguro de llamar varias veces. */
export function ensureSeeded(): Promise<void> {
  seeding ??= runSeed().catch((error: unknown) => {
    seeding = null;
    throw error;
  });
  return seeding;
}

async function runSeed(): Promise<void> {
  await db.transaction("rw", [db.exercises, db.side_quest_catalog, db.profiles, db.meta], async () => {
    const stored = await db.meta.get("seed_version");
    if (typeof stored?.value === "number" && stored.value >= SEED_VERSION) return;

    const base = { user_id: null, created_at: SEED_TIMESTAMP, updated_at: SEED_TIMESTAMP, deleted_at: null };

    const exerciseIds = new Set(await db.exercises.toCollection().primaryKeys());
    const exercises: Exercise[] = EXERCISE_SEED.filter((e) => !exerciseIds.has(e.id)).map((e) => ({
      ...base,
      ...e,
      pinned_notes: null,
      is_custom: false,
    }));
    await db.exercises.bulkAdd(exercises);

    const questIds = new Set(await db.side_quest_catalog.toCollection().primaryKeys());
    const quests: SideQuest[] = SIDE_QUEST_SEED.filter((q) => !questIds.has(q.id)).map((q) => ({
      ...base,
      ...q,
    }));
    await db.side_quest_catalog.bulkAdd(quests);

    if ((await db.profiles.count()) === 0) {
      const now = nowIso();
      const profile: Profile = {
        id: newId(),
        user_id: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        username: "Aventurero",
        avatar_url: null,
        total_xp: 0,
        level: 1,
        current_class: null,
        str_xp: 0,
        agi_xp: 0,
        int_xp: 0,
        sta_xp: 0,
        wil_xp: 0,
        gym_enabled: true,
      };
      await db.profiles.add(profile);
    }

    await db.meta.put({ key: "seed_version", value: SEED_VERSION });
  });
}
