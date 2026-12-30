import { relativeStrength } from "@/lib/body/relative";
import { db } from "@/lib/db/dexie";
import { alive, insertRow, softDeleteRows } from "@/lib/db/repo";
import { addDays, localDateOf, startOfWeek } from "@/lib/dates";
import { loadGymEnabled } from "@/lib/gym/enabled";
import { setVolume } from "@/lib/gym/progression";
import { serialize } from "@/lib/lock";
import { weekHabitRatio } from "@/lib/review/weekly";
import { refreshProfile } from "@/lib/rpg/xp";
import { newId, toLocalISODate } from "@/lib/utils";
import type {
  Attribute,
  BodyWeight,
  DailySideQuest,
  Exercise,
  Habit,
  HabitLog,
  ISODate,
  Rarity,
  UUID,
  WorkoutSession,
  WorkoutSet,
} from "@/types/db";

/**
 * Hazañas: logros únicos que se calculan a partir de los datos (nada que
 * marcar a mano) y dan XP una sola vez. La XP se registra en `xp_ledger` como
 * `bonus` con un `source_id` fijo por hazaña, así se sincroniza con todo lo
 * demás y se sabe si ya se otorgó.
 *
 * Los números de `n` son definitivos: no se reordenan ni se reutilizan.
 */

export const ACHIEVEMENT_XP: Record<Rarity, number> = { common: 40, rare: 80, epic: 150 };

interface Progress {
  value: number;
  target: number;
}

interface AchievementContext {
  today: ISODate;
  sessions: WorkoutSession[];
  sessionDate: Map<string, ISODate>;
  sets: WorkoutSet[];
  exercises: Map<string, Exercise>;
  weights: BodyWeight[];
  habits: Habit[];
  logs: HabitLog[];
  sideQuests: DailySideQuest[];
}

export interface AchievementDef {
  n: number;
  /** Depende de entrenar: se oculta sin gym (salvo si ya se consiguió). */
  gym?: boolean;
  title: string;
  description: string;
  attribute: Attribute;
  rarity: Rarity;
  progress: (ctx: AchievementContext) => Progress;
}

const count = (value: number, target: number): Progress => ({ value: Math.min(value, target), target });

const isUnit = (habit: Habit | undefined, units: string[]) =>
  !!habit?.unit && units.includes(habit.unit.trim().toLowerCase());

function bestDailyValue(ctx: AchievementContext, units: string[]): number {
  const habits = new Map(ctx.habits.map((h) => [h.id, h]));
  let best = 0;
  for (const log of ctx.logs) if (isUnit(habits.get(log.habit_id), units)) best = Math.max(best, log.current_value);
  return best;
}

function totalValue(ctx: AchievementContext, units: string[]): number {
  const habits = new Map(ctx.habits.map((h) => [h.id, h]));
  return ctx.logs.reduce((sum, log) => (isUnit(habits.get(log.habit_id), units) ? sum + log.current_value : sum), 0);
}

function bestRelative(ctx: AchievementContext): number {
  return relativeStrength(ctx.sets, ctx.sessionDate, ctx.exercises, ctx.weights, null)[0]?.ratio ?? 0;
}

function perfectWeeks(ctx: AchievementContext): number {
  if (ctx.logs.length === 0) return 0;
  const first = ctx.logs.reduce((min, l) => (l.log_date < min ? l.log_date : min), ctx.today);
  let weeks = 0;
  // Solo semanas ya terminadas (de lunes a domingo, antes de hoy).
  for (let start = startOfWeek(first); addDays(start, 6) < ctx.today; start = addDays(start, 7)) {
    if (weekHabitRatio(ctx.habits, ctx.logs, start) === 1) weeks++;
  }
  return weeks;
}

function longestWeighInStreak(weights: BodyWeight[]): number {
  const weeks = [...new Set(weights.map((w) => startOfWeek(w.measured_on)))].sort();
  let best = 0;
  let run = 0;
  for (let i = 0; i < weeks.length; i++) {
    run = i > 0 && addDays(weeks[i - 1], 7) === weeks[i] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

const REPS = ["reps", "rep", "repeticiones"];
const KM = ["km"];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    n: 1,
    gym: true,
    title: "Primer paso",
    description: "Termina tu primer entreno.",
    attribute: "STR",
    rarity: "common",
    progress: (ctx) => count(ctx.sessions.length, 1),
  },
  {
    n: 2,
    gym: true,
    title: "Forjado en hierro",
    description: "Termina 25 entrenos.",
    attribute: "STR",
    rarity: "rare",
    progress: (ctx) => count(ctx.sessions.length, 25),
  },
  {
    n: 3,
    gym: true,
    title: "Centurión",
    description: "Termina 100 entrenos.",
    attribute: "STR",
    rarity: "epic",
    progress: (ctx) => count(ctx.sessions.length, 100),
  },
  {
    n: 4,
    gym: true,
    title: "Golpe crítico",
    description: "Consigue tu primer récord personal.",
    attribute: "STR",
    rarity: "common",
    progress: (ctx) => count(ctx.sets.filter((s) => s.is_pr).length, 1),
  },
  {
    n: 5,
    gym: true,
    title: "Rompemarcas",
    description: "Consigue 25 récords personales.",
    attribute: "STR",
    rarity: "rare",
    progress: (ctx) => count(ctx.sets.filter((s) => s.is_pr).length, 25),
  },
  {
    n: 6,
    gym: true,
    title: "Dueño de tu peso",
    description: "Fuerza relativa de 1,0× en barra o mancuernas: levanta tu peso corporal.",
    attribute: "STR",
    rarity: "rare",
    progress: (ctx) => count(Math.floor(bestRelative(ctx) * 100), 100),
  },
  {
    n: 7,
    gym: true,
    title: "Más que tú mismo",
    description: "Fuerza relativa de 1,5× en barra o mancuernas.",
    attribute: "STR",
    rarity: "epic",
    progress: (ctx) => count(Math.floor(bestRelative(ctx) * 100), 150),
  },
  {
    n: 8,
    gym: true,
    title: "Cien toneladas",
    description: "Acumula 100 t de volumen levantado.",
    attribute: "STA",
    rarity: "rare",
    progress: (ctx) =>
      count(Math.floor(ctx.sets.reduce((sum, s) => sum + setVolume(s, ctx.exercises.get(s.exercise_id)), 0) / 1000), 100),
  },
  {
    n: 9,
    title: "Centenario",
    description: "100 repeticiones en un día en un hábito medido en reps (p. ej. flexiones).",
    attribute: "STR",
    rarity: "rare",
    progress: (ctx) => count(Math.floor(bestDailyValue(ctx, REPS)), 100),
  },
  {
    n: 10,
    title: "Cinco mil",
    description: "Corre 5 km en un día (hábito medido en km).",
    attribute: "AGI",
    rarity: "rare",
    progress: (ctx) => count(Math.floor(bestDailyValue(ctx, KM) * 10) / 10, 5),
  },
  {
    n: 11,
    title: "Fondista",
    description: "Acumula 50 km en hábitos medidos en km.",
    attribute: "AGI",
    rarity: "epic",
    progress: (ctx) => count(Math.floor(totalValue(ctx, KM) * 10) / 10, 50),
  },
  {
    n: 12,
    title: "Semana perfecta",
    description: "Cumple el 100 % de tus hábitos de lunes a domingo.",
    attribute: "WIL",
    rarity: "rare",
    progress: (ctx) => count(perfectWeeks(ctx), 1),
  },
  {
    n: 13,
    title: "Diez lunes",
    description: "Pésate 10 semanas seguidas.",
    attribute: "STA",
    rarity: "rare",
    progress: (ctx) => count(longestWeighInStreak(ctx.weights), 10),
  },
  {
    n: 14,
    title: "Aventurero",
    description: "Completa 25 side quests.",
    attribute: "WIL",
    rarity: "rare",
    progress: (ctx) => count(ctx.sideQuests.filter((q) => q.completed).length, 25),
  },
];

/** `source_id` fijo de cada hazaña en `xp_ledger`. */
export function achievementSourceId(n: number): UUID {
  return `a0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/** Id fijo de su fila de XP: si dos dispositivos la otorgan a la vez, es la misma fila. */
function achievementEntryId(n: number): UUID {
  return `a1000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

async function loadContext(today: ISODate): Promise<AchievementContext> {
  const sessions = await db.workout_sessions.filter((s) => alive(s) && !!s.finished_at).toArray();
  const sessionDate = new Map(sessions.map((s) => [s.id, localDateOf(s.started_at)]));
  const sets = await db.workout_sets
    .filter((s) => alive(s) && !!s.completed_at && s.set_type === "working" && sessionDate.has(s.session_id))
    .toArray();
  const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
  const weights = (await db.body_weights.orderBy("measured_on").toArray()).filter(alive);
  const habits = await db.habits.filter(alive).toArray();
  const logs = await db.habit_logs.filter(alive).toArray();
  const sideQuests = await db.daily_side_quests.filter(alive).toArray();
  return { today, sessions, sessionDate, sets, exercises, weights, habits, logs, sideQuests };
}

export interface AchievementState {
  def: AchievementDef;
  progress: Progress;
  /** Fecha en que se otorgó (o null si sigue bloqueada). */
  unlockedAt: string | null;
}

/** Estado de todas las hazañas (para la hoja de personaje). Funciona en `useLiveQuery`. */
export async function loadAchievements(today: ISODate): Promise<AchievementState[]> {
  const ctx = await loadContext(today);
  const entries = await db.xp_ledger.filter((e) => alive(e) && e.source_type === "bonus").toArray();
  const unlocked = new Map(entries.map((e) => [e.source_id, e.created_at]));
  const gym = await loadGymEnabled();
  return ACHIEVEMENTS.filter((def) => gym || !def.gym || unlocked.has(achievementSourceId(def.n))).map((def) => ({
    def,
    progress: def.progress(ctx),
    unlockedAt: unlocked.get(achievementSourceId(def.n)) ?? null,
  }));
}

/**
 * Otorga la XP de las hazañas cumplidas que aún no la tienen. Con
 * `allowRevoke` también retira las que ya no se cumplen (solo tras una acción
 * explícita, como corregir o borrar un entreno: con datos a medio sincronizar
 * se podría retirar una hazaña legítima).
 */
export function syncAchievements({ allowRevoke = false } = {}): Promise<AchievementDef[]> {
  return serialize("achievements", async () => {
    const ctx = await loadContext(toLocalISODate());
    const unlocked: AchievementDef[] = [];
    let changed = false;
    for (const def of ACHIEVEMENTS) {
      const { value, target } = def.progress(ctx);
      const sourceId = achievementSourceId(def.n);
      const entries = await db.xp_ledger.where("[source_type+source_id]").equals(["bonus", sourceId]).toArray();
      const live = entries.filter(alive);
      const done = value >= target;
      if (done && live.length === 0) {
        const id = achievementEntryId(def.n);
        await insertRow("xp_ledger", {
          id: entries.some((e) => e.id === id) ? newId() : id,
          attribute: def.attribute,
          amount: ACHIEVEMENT_XP[def.rarity],
          source_type: "bonus",
          source_id: sourceId,
        });
        unlocked.push(def);
        changed = true;
      } else if (!done && live.length > 0 && allowRevoke) {
        await softDeleteRows(
          "xp_ledger",
          live.map((e) => e.id),
        );
        changed = true;
      }
    }
    if (changed) await refreshProfile();
    return unlocked;
  });
}
