import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { addDays, isoWeekday, localDateOf, startOfWeek } from "@/lib/dates";
import { getLogFor, indexLogs, isFlexible, isHabitLive, isScheduledOn } from "@/lib/habits/schedule";
import type { BodyWeight, Habit, HabitLog, ISODate, WorkoutSession, WorkoutSet, XpLedgerEntry } from "@/types/db";

/**
 * Examen semanal: la semana pasada (lunes a domingo) frente a la anterior.
 * Aparece en Hoy el lunes y el martes, hasta que se cierra.
 */

export const WEEKLY_REVIEW_SEEN_KEY = "weekly_review_seen";
/** Días de la semana (ISO) en los que se muestra: lunes y martes. */
const SHOW_UNTIL_WEEKDAY = 2;

export interface WeekStats {
  start: ISODate;
  end: ISODate;
  workouts: number;
  volume: number;
  prs: number;
  /** Cumplimiento de hábitos (0–1) o null si no había ninguno programado. */
  habits: number | null;
  xp: number;
}

export interface WeeklyReview {
  week: WeekStats;
  previous: WeekStats;
  /** Último peso conocido y cambio frente al de hace una semana. */
  weight: { current: number; change: number | null } | null;
}

interface ReviewInput {
  sessions: WorkoutSession[];
  prSets: WorkoutSet[];
  habits: Habit[];
  logs: HabitLog[];
  ledger: XpLedgerEntry[];
  weights: BodyWeight[];
}

/** Cumplimiento de hábitos de una semana (lunes `start`): flexibles por objetivo semanal, el resto por día. */
export function weekHabitRatio(habits: Habit[], logs: HabitLog[], start: ISODate): number | null {
  const index = indexLogs(logs);
  let scheduled = 0;
  let completed = 0;
  for (const habit of habits) {
    if (isFlexible(habit)) {
      if (!isHabitLive(habit, addDays(start, 6))) continue;
      const target = habit.frequency_config.times_per_week ?? 3;
      let done = 0;
      for (let i = 0; i < 7; i++) {
        const log = getLogFor(index, habit.id, addDays(start, i));
        if (log?.completed || log?.is_frozen) done++;
      }
      scheduled += target;
      completed += Math.min(done, target);
      continue;
    }
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      if (!isScheduledOn(habit, date)) continue;
      const log = getLogFor(index, habit.id, date);
      if (log?.is_frozen && !log.completed) continue;
      scheduled++;
      if (log?.completed) completed++;
    }
  }
  return scheduled === 0 ? null : completed / scheduled;
}

function statsFor(input: ReviewInput, start: ISODate): WeekStats {
  const end = addDays(start, 6);
  const inWeek = (date: ISODate) => date >= start && date <= end;
  const sessions = input.sessions.filter((s) => inWeek(localDateOf(s.started_at)));
  const sessionIds = new Set(sessions.map((s) => s.id));
  return {
    start,
    end,
    workouts: sessions.length,
    volume: sessions.reduce((sum, s) => sum + s.total_volume, 0),
    prs: input.prSets.filter((s) => sessionIds.has(s.session_id)).length,
    habits: weekHabitRatio(input.habits, input.logs, start),
    xp: input.ledger.filter((e) => inWeek(localDateOf(e.created_at))).reduce((sum, e) => sum + e.amount, 0),
  };
}

function lastWeightUntil(weights: BodyWeight[], date: ISODate): BodyWeight | undefined {
  return [...weights].reverse().find((w) => w.measured_on <= date);
}

/** Datos del examen de la semana anterior a `today`. */
export async function loadWeeklyReview(today: ISODate): Promise<WeeklyReview> {
  const start = addDays(startOfWeek(today), -7);
  const previousStart = addDays(start, -7);
  const from = previousStart;

  const sessions = await db.workout_sessions
    .filter((s) => alive(s) && !!s.finished_at && localDateOf(s.started_at) >= from)
    .toArray();
  const ids = new Set(sessions.map((s) => s.id));
  const prSets = await db.workout_sets.filter((s) => alive(s) && s.is_pr && ids.has(s.session_id)).toArray();
  const habits = await db.habits.filter(alive).toArray();
  const logs = await db.habit_logs.where("log_date").aboveOrEqual(from).filter(alive).toArray();
  const ledger = await db.xp_ledger.filter((e) => alive(e) && localDateOf(e.created_at) >= from).toArray();
  const weights = (await db.body_weights.orderBy("measured_on").toArray()).filter(alive);

  const input: ReviewInput = { sessions, prSets, habits, logs, ledger, weights };
  const current = lastWeightUntil(weights, today);
  const before = lastWeightUntil(weights, addDays(today, -7));
  return {
    week: statsFor(input, start),
    previous: statsFor(input, previousStart),
    weight: current
      ? { current: current.weight_kg, change: before && before.id !== current.id ? current.weight_kg - before.weight_kg : null }
      : null,
  };
}

/** ¿Se muestra hoy? Lunes y martes, si la semana pasada no se ha cerrado ya. */
export function reviewVisible(today: ISODate, seenWeek: unknown): boolean {
  if (isoWeekday(today) > SHOW_UNTIL_WEEKDAY) return false;
  return seenWeek !== addDays(startOfWeek(today), -7);
}

export async function dismissWeeklyReview(today: ISODate): Promise<void> {
  await db.meta.put({ key: WEEKLY_REVIEW_SEEN_KEY, value: addDays(startOfWeek(today), -7) });
}

/** Hubo algo que revisar (si la semana estuvo vacía, no se muestra). */
export function hasActivity(stats: WeekStats): boolean {
  return stats.workouts > 0 || stats.xp > 0 || stats.habits !== null;
}
