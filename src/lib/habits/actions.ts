import { XP_REWARDS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive, insertRow, softDeleteRow, updateRow, type NewRow, type RowPatch } from "@/lib/db/repo";
import { round2 } from "@/lib/format";
import { dayCompletion, indexLogs, isScheduledOn } from "@/lib/habits/schedule";
import { serialize } from "@/lib/lock";
import { awardXp, hasXpFrom, refreshProfile, revokeXp } from "@/lib/rpg/xp";
import type { Habit, HabitLog, HabitType, ISODate, LinkedEvent, UUID } from "@/types/db";

export function defaultXpFor(type: HabitType): number {
  return type === "quantitative" ? XP_REWARDS.habitQuantitative : XP_REWARDS.habitBinary;
}

/** `source_id` determinista del bono diario: evita duplicarlo entre dispositivos. */
export function dailyBonusSourceId(date: ISODate): UUID {
  return `b0000000-0000-4000-8000-0000${date.replaceAll("-", "")}`;
}

export async function findLog(habitId: UUID, date: ISODate): Promise<HabitLog | undefined> {
  const logs = await db.habit_logs.where("[habit_id+log_date]").equals([habitId, date]).filter(alive).toArray();
  return logs.sort((a, b) => Number(b.completed) - Number(a.completed) || b.updated_at.localeCompare(a.updated_at))[0];
}

async function ensureLog(habit: Habit, date: ISODate): Promise<HabitLog> {
  return (
    (await findLog(habit.id, date)) ??
    insertRow("habit_logs", {
      habit_id: habit.id,
      log_date: date,
      current_value: 0,
      completed: false,
      is_frozen: false,
      xp_earned: 0,
    })
  );
}

type LogChange = Partial<Pick<HabitLog, "current_value" | "completed" | "is_frozen">>;

export interface HabitChangeResult {
  /** XP ganada (positiva) o revertida (negativa) por el propio hábito. */
  xpDelta: number;
  completedNow: boolean;
  /** XP del bono "todas las Main Quests" si se acaba de conseguir. */
  bonusXp: number | null;
}

/**
 * Cambia el registro de un día y mantiene la XP coherente: otorga al completar,
 * revierte al desmarcar y recalcula el bono diario. Serializado por hábito y día.
 */
async function mutateLog(habit: Habit, date: ISODate, change: (log: HabitLog) => LogChange): Promise<HabitChangeResult> {
  return serialize(`habit:${habit.id}:${date}`, async () => {
    const log = await ensureLog(habit, date);
    const next = change(log);
    const wasCompleted = log.completed;
    const willComplete = next.completed ?? wasCompleted;

    let xpEarned = log.xp_earned;
    let xpDelta = 0;
    if (!wasCompleted && willComplete) {
      const entry = await awardXp({
        attribute: habit.attribute,
        base: habit.xp_reward,
        source_type: "habit",
        source_id: log.id,
      });
      xpEarned = entry.amount;
      xpDelta = entry.amount;
      next.is_frozen = false;
    } else if (wasCompleted && !willComplete) {
      xpDelta = -(await revokeXp("habit", log.id));
      xpEarned = 0;
    }

    await updateRow("habit_logs", log.id, { ...next, xp_earned: xpEarned });
    const bonusXp = await syncDailyBonus(date);
    await refreshProfile();
    return { xpDelta, completedNow: !wasCompleted && willComplete, bonusXp };
  });
}

export function toggleBinaryHabit(habit: Habit, date: ISODate) {
  return mutateLog(habit, date, (log) => ({ completed: !log.completed, current_value: log.completed ? 0 : 1 }));
}

export function incrementHabit(habit: Habit, date: ISODate, delta: number) {
  return mutateLog(habit, date, (log) => {
    const value = Math.max(0, round2(log.current_value + delta));
    return { current_value: value, completed: habit.target_value != null && value >= habit.target_value };
  });
}

export function setHabitValue(habit: Habit, date: ISODate, value: number) {
  return mutateLog(habit, date, () => {
    const v = Math.max(0, round2(value));
    return { current_value: v, completed: habit.target_value != null && v >= habit.target_value };
  });
}

/** Congela (o descongela) un día: ni suma ni rompe la racha. */
export function freezeHabit(habit: Habit, date: ISODate, frozen: boolean) {
  return mutateLog(habit, date, (log) => (log.completed ? {} : { is_frozen: frozen }));
}

/** Completa los hábitos vinculados a un evento del sistema (p. ej. terminar un entreno). */
export async function triggerLinkedEvent(
  event: LinkedEvent,
  date: ISODate,
): Promise<{ habit: Habit; xp: number; bonusXp: number | null }[]> {
  const habits = await db.habits
    .filter((h) => !h.deleted_at && h.type === "linked" && h.linked_event === event && isScheduledOn(h, date))
    .toArray();
  const results: { habit: Habit; xp: number; bonusXp: number | null }[] = [];
  for (const habit of habits) {
    const result = await mutateLog(habit, date, (log) => (log.completed ? {} : { completed: true, current_value: 1 }));
    if (result.completedNow) results.push({ habit, xp: result.xpDelta, bonusXp: result.bonusXp });
  }
  return results;
}

/** Concede o retira el bono "+25 XP WIL" según el estado del día. Devuelve la XP si se acaba de conceder. */
export function syncDailyBonus(date: ISODate): Promise<number | null> {
  return serialize(`bonus:${date}`, async () => {
    const [habits, logs] = await Promise.all([
      db.habits.filter(alive).toArray(),
      db.habit_logs.where("log_date").equals(date).filter(alive).toArray(),
    ]);
    const { scheduled, completed } = dayCompletion(habits, indexLogs(logs), date);
    const sourceId = dailyBonusSourceId(date);
    const has = await hasXpFrom("bonus", sourceId);
    const earned = scheduled > 0 && completed === scheduled;

    if (earned && !has) {
      const entry = await awardXp({
        attribute: "WIL",
        base: XP_REWARDS.allMainQuestsBonus,
        source_type: "bonus",
        source_id: sourceId,
      });
      return entry.amount;
    }
    if (!earned && has) await revokeXp("bonus", sourceId);
    return null;
  });
}

// ---------------------------------------------------------------------------
// Gestión de hábitos
// ---------------------------------------------------------------------------

export type HabitDraft = Omit<NewRow<"habits">, "order_index">;

export async function createHabit(draft: HabitDraft): Promise<Habit> {
  const habits = await db.habits.filter(alive).toArray();
  const order = habits.reduce((max, h) => Math.max(max, h.order_index), -1) + 1;
  return insertRow("habits", { ...draft, order_index: order });
}

export function updateHabit(id: UUID, patch: RowPatch<"habits">) {
  return updateRow("habits", id, patch);
}

export async function deleteHabit(id: UUID): Promise<void> {
  await softDeleteRow("habits", id);
  await refreshProfile();
}

/** Mueve un hábito una posición arriba (-1) o abajo (+1). */
export async function moveHabit(id: UUID, direction: -1 | 1): Promise<void> {
  const habits = (await db.habits.filter(alive).toArray()).sort((a, b) => a.order_index - b.order_index);
  const i = habits.findIndex((h) => h.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= habits.length) return;
  // Normaliza los índices para que el intercambio siempre tenga efecto.
  const reordered = [...habits];
  [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  for (const [index, habit] of reordered.entries()) {
    if (habit.order_index !== index) await updateRow("habits", habit.id, { order_index: index });
  }
}

const base = { linked_event: null, target_value: null, unit: null, quick_increments: [], freezes_per_month: 2, is_active: true };

/** Plantillas para crear hábitos con un toque. */
export const HABIT_PRESETS: HabitDraft[] = [
  {
    ...base,
    name: "Beber agua",
    type: "quantitative",
    target_value: 3000,
    unit: "ml",
    quick_increments: [250, 500],
    time_of_day: "any",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "STA",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Entrenar",
    type: "linked",
    linked_event: "on_workout_complete",
    time_of_day: "afternoon",
    frequency_type: "x_per_week",
    frequency_config: { times_per_week: 4 },
    attribute: "STR",
    xp_reward: XP_REWARDS.habitBinary,
  },
  {
    ...base,
    name: "Leer",
    type: "quantitative",
    target_value: 20,
    unit: "págs",
    quick_increments: [5, 10],
    time_of_day: "night",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "INT",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Tomar creatina",
    type: "binary",
    time_of_day: "morning",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "STA",
    xp_reward: XP_REWARDS.habitBinary,
  },
  {
    ...base,
    name: "Tender la cama",
    type: "binary",
    time_of_day: "morning",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "WIL",
    xp_reward: XP_REWARDS.habitBinary,
  },
  {
    ...base,
    name: "Meditar",
    type: "quantitative",
    target_value: 10,
    unit: "min",
    quick_increments: [5, 10],
    time_of_day: "morning",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "WIL",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Caminar",
    type: "quantitative",
    target_value: 8000,
    unit: "pasos",
    quick_increments: [1000, 2000],
    time_of_day: "any",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "AGI",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Estudiar",
    type: "quantitative",
    target_value: 30,
    unit: "min",
    quick_increments: [15, 30],
    time_of_day: "afternoon",
    frequency_type: "specific_days",
    frequency_config: { days: [1, 2, 3, 4, 5] },
    attribute: "INT",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Flexiones",
    type: "quantitative",
    target_value: 50,
    unit: "reps",
    quick_increments: [10, 20],
    time_of_day: "any",
    frequency_type: "daily",
    frequency_config: {},
    attribute: "STR",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Saltar la cuerda",
    type: "quantitative",
    target_value: 10,
    unit: "min",
    quick_increments: [1, 5],
    time_of_day: "any",
    frequency_type: "x_per_week",
    frequency_config: { times_per_week: 3 },
    attribute: "AGI",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
  {
    ...base,
    name: "Correr",
    type: "quantitative",
    target_value: 3,
    unit: "km",
    quick_increments: [0.5, 1],
    time_of_day: "any",
    frequency_type: "x_per_week",
    frequency_config: { times_per_week: 3 },
    attribute: "AGI",
    xp_reward: XP_REWARDS.habitQuantitative,
  },
];

/** Plantillas disponibles: sin gym no se ofrecen las que se completan al entrenar. */
export function habitPresets(gymEnabled: boolean): HabitDraft[] {
  return gymEnabled ? HABIT_PRESETS : HABIT_PRESETS.filter((p) => p.type !== "linked");
}
