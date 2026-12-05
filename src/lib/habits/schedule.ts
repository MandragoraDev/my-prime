import { WEEKDAY_SHORT, addDays, isoWeekday, localDateOf, monthKey, startOfWeek } from "@/lib/dates";
import type { Habit, HabitLog, ISODate } from "@/types/db";

/**
 * Reglas de calendario de los hábitos (funciones puras).
 *
 * - `daily` y `specific_days` tienen días "programados": si no se cumplen (ni se
 *   congelan) cuentan como fallo.
 * - `x_per_week` es flexible: nunca penaliza un día concreto; solo suma cuando se
 *   cumple, y su racha se mide en semanas.
 */

export type LogIndex = Map<string, HabitLog>;

const logKey = (habitId: string, date: ISODate) => `${habitId}|${date}`;

/** Indexa los registros por hábito y día. Si hay duplicados (p. ej. tras sincronizar), gana el completado. */
export function indexLogs(logs: HabitLog[]): LogIndex {
  const index: LogIndex = new Map();
  for (const log of logs) {
    if (log.deleted_at) continue;
    const key = logKey(log.habit_id, log.log_date);
    const current = index.get(key);
    if (!current || (log.completed && !current.completed) || (log.completed === current.completed && log.updated_at > current.updated_at)) {
      index.set(key, log);
    }
  }
  return index;
}

export function getLogFor(index: LogIndex, habitId: string, date: ISODate): HabitLog | undefined {
  return index.get(logKey(habitId, date));
}

/** El hábito existe y está activo en esa fecha. */
export function isHabitLive(habit: Habit, date: ISODate): boolean {
  return !habit.deleted_at && habit.is_active && localDateOf(habit.created_at) <= date;
}

export function isFlexible(habit: Habit): boolean {
  return habit.frequency_type === "x_per_week";
}

/** Toca hoy (los flexibles siempre están disponibles). */
export function isScheduledOn(habit: Habit, date: ISODate): boolean {
  if (!isHabitLive(habit, date)) return false;
  switch (habit.frequency_type) {
    case "daily":
    case "x_per_week":
      return true;
    case "specific_days":
      return (habit.frequency_config.days ?? []).includes(isoWeekday(date));
  }
}

export interface DayCompletion {
  /** Hábitos que cuentan para el % del día (los congelados no cuentan). */
  scheduled: number;
  completed: number;
  frozen: number;
}

/** % de cumplimiento de un día: base del bono diario, la Racha Imparable y el heatmap. */
export function dayCompletion(habits: Habit[], index: LogIndex, date: ISODate): DayCompletion {
  let scheduled = 0;
  let completed = 0;
  let frozen = 0;
  for (const habit of habits) {
    if (!isScheduledOn(habit, date)) continue;
    const log = getLogFor(index, habit.id, date);
    if (log?.completed) {
      scheduled++;
      completed++;
    } else if (log?.is_frozen) {
      frozen++;
    } else if (!isFlexible(habit)) {
      scheduled++;
    }
  }
  return { scheduled, completed, frozen };
}

export function completionRatio({ scheduled, completed }: DayCompletion): number | null {
  return scheduled === 0 ? null : completed / scheduled;
}

/** Progreso semanal de un hábito flexible (cumplidos + congelados de lunes a domingo). */
export function weekProgress(habit: Habit, index: LogIndex, date: ISODate): { done: number; target: number } {
  const monday = startOfWeek(date);
  let done = 0;
  for (let i = 0; i < 7; i++) {
    const log = getLogFor(index, habit.id, addDays(monday, i));
    if (log?.completed || log?.is_frozen) done++;
  }
  return { done, target: habit.frequency_config.times_per_week ?? 3 };
}

/** Congelaciones que quedan en el mes de `date`. */
export function freezesLeft(habit: Habit, logs: HabitLog[], date: ISODate): number {
  const month = monthKey(date);
  const used = logs.filter(
    (l) => l.habit_id === habit.id && !l.deleted_at && l.is_frozen && monthKey(l.log_date) === month,
  ).length;
  return Math.max(0, habit.freezes_per_month - used);
}

export function frequencyLabel(habit: Habit): string {
  switch (habit.frequency_type) {
    case "daily":
      return "Diario";
    case "x_per_week":
      return `${habit.frequency_config.times_per_week ?? 3}× por semana`;
    case "specific_days": {
      const days = [...(habit.frequency_config.days ?? [])].sort((a, b) => a - b);
      if (days.length === 5 && days.every((d, i) => d === i + 1)) return "Lun – Vie";
      if (days.length === 2 && days[0] === 6 && days[1] === 7) return "Fines de semana";
      return days.map((d) => WEEKDAY_SHORT[d - 1]).join(" · ") || "Sin días";
    }
  }
}

export interface Streak {
  count: number;
  unit: "día" | "semana";
}

/**
 * Racha actual. Los días congelados ni suman ni rompen; el día de hoy (o la
 * semana en curso) aún sin cumplir tampoco rompe: todavía hay tiempo.
 */
export function habitStreak(habit: Habit, index: LogIndex, today: ISODate): Streak {
  const createdOn = localDateOf(habit.created_at);

  if (isFlexible(habit)) {
    const target = habit.frequency_config.times_per_week ?? 3;
    let count = 0;
    for (let week = startOfWeek(today), i = 0; i < 260 && addDays(week, 6) >= createdOn; week = addDays(week, -7), i++) {
      let done = 0;
      for (let d = 0; d < 7; d++) {
        const log = getLogFor(index, habit.id, addDays(week, d));
        if (log?.completed || log?.is_frozen) done++;
      }
      if (done >= target) count++;
      else if (i > 0) break;
    }
    return { count, unit: "semana" };
  }

  let count = 0;
  for (let date = today, i = 0; i < 730 && date >= createdOn; date = addDays(date, -1), i++) {
    if (!isScheduledOn(habit, date) && habit.frequency_type === "specific_days") continue;
    const log = getLogFor(index, habit.id, date);
    if (log?.completed) count++;
    else if (log?.is_frozen || date === today) continue;
    else break;
  }
  return { count, unit: "día" };
}

export function formatStreak({ count, unit }: Streak): string {
  return `${count} ${unit === "semana" ? "sem" : count === 1 ? "día" : "días"}`;
}
