import { db } from "@/lib/db/dexie";
import { alive, insertRow, softDeleteRows, updateRow } from "@/lib/db/repo";
import { addDays, localDateOf } from "@/lib/dates";
import {
  computeCharacter,
  computeEffects,
  xpMultiplier,
  type ActiveEffect,
  type CharacterInput,
} from "@/lib/rpg/character";
import { toLocalISODate } from "@/lib/utils";
import type { Attribute, UUID, XpLedgerEntry, XpSourceType } from "@/types/db";

/** Lee de IndexedDB todo lo que necesita el motor RPG. Funciona dentro de `useLiveQuery`. */
export async function loadCharacterInput(now: Date = new Date()): Promise<CharacterInput> {
  const today = toLocalISODate(now);
  const [ledger, sessions, habits, logs, profile] = await Promise.all([
    db.xp_ledger.filter((e) => !e.deleted_at).toArray(),
    db.workout_sessions.filter((s) => !s.deleted_at && !!s.finished_at).toArray(),
    db.habits.filter((h) => !h.deleted_at).toArray(),
    db.habit_logs
      .where("log_date")
      .aboveOrEqual(addDays(today, -70))
      .filter((l) => !l.deleted_at)
      .toArray(),
    db.profiles.filter((p) => !p.deleted_at).first(),
  ]);

  let startedOn = profile ? localDateOf(profile.created_at) : today;
  for (const entry of ledger) {
    const day = localDateOf(entry.created_at);
    if (day < startedOn) startedOn = day;
  }

  return { today, nowMs: now.getTime(), ledger, sessions, habits, logs, startedOn };
}

export async function loadEffects(): Promise<ActiveEffect[]> {
  return computeEffects(await loadCharacterInput());
}

export interface AwardInput {
  attribute: Attribute;
  base: number;
  source_type: XpSourceType;
  source_id: UUID | null;
}

/**
 * Registra XP en el libro mayor aplicando los multiplicadores de los buffs
 * activos. Pasa `effects` si vas a otorgar varias entradas seguidas.
 */
export async function awardXp(input: AwardInput, effects?: ActiveEffect[]): Promise<XpLedgerEntry> {
  const active = effects ?? (await loadEffects());
  const amount = Math.max(1, Math.round(input.base * xpMultiplier(active, input.attribute)));
  return insertRow("xp_ledger", {
    attribute: input.attribute,
    amount,
    source_type: input.source_type,
    source_id: input.source_id,
  });
}

/** Revierte (borrado lógico) la XP de una fuente: deshacer un hábito, una misión o un entreno. */
export async function revokeXp(sourceType: XpSourceType, sourceId: UUID): Promise<number> {
  const entries = await db.xp_ledger
    .where("[source_type+source_id]")
    .equals([sourceType, sourceId])
    .filter(alive)
    .toArray();
  await softDeleteRows(
    "xp_ledger",
    entries.map((e) => e.id),
  );
  return entries.reduce((sum, e) => sum + e.amount, 0);
}

export async function hasXpFrom(sourceType: XpSourceType, sourceId: UUID): Promise<boolean> {
  const count = await db.xp_ledger
    .where("[source_type+source_id]")
    .equals([sourceType, sourceId])
    .filter(alive)
    .count();
  return count > 0;
}

/**
 * Actualiza la caché de XP/nivel/clase del perfil (la fuente de verdad sigue
 * siendo `xp_ledger`; el perfil resume el estado para Supabase).
 */
export async function refreshProfile(): Promise<void> {
  const profile = await db.profiles.filter((p) => !p.deleted_at).first();
  if (!profile) return;
  const state = computeCharacter(await loadCharacterInput());
  const patch = {
    total_xp: state.level.total,
    level: state.level.level,
    current_class: state.characterClass.name,
    str_xp: state.totals.STR,
    agi_xp: state.totals.AGI,
    int_xp: state.totals.INT,
    sta_xp: state.totals.STA,
    wil_xp: state.totals.WIL,
  };
  const changed = (Object.keys(patch) as (keyof typeof patch)[]).some((k) => profile[k] !== patch[k]);
  if (changed) await updateRow("profiles", profile.id, patch);
}
