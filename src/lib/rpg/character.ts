import { ATTRIBUTES, ATTRIBUTE_META } from "@/lib/constants";
import { DAY_MS, addDays, diffDays, localDateOf } from "@/lib/dates";
import { completionRatio, dayCompletion, getLogFor, indexLogs, type LogIndex } from "@/lib/habits/schedule";
import { determineClass, type CharacterClass } from "@/lib/rpg/classes";
import { levelFromXp, type LevelProgress } from "@/lib/rpg/levels";
import type { Attribute, Habit, HabitLog, ISODate, WorkoutSession, XpLedgerEntry } from "@/types/db";

/**
 * Motor RPG (funciones puras): niveles, clase dinámica, buffs y debuffs a partir
 * del libro mayor de XP y la actividad reciente. La UI y las acciones que
 * otorgan XP usan exactamente el mismo cálculo.
 */

export interface CharacterInput {
  today: ISODate;
  nowMs: number;
  /** Entradas vivas del libro mayor (sin borrado lógico). */
  ledger: XpLedgerEntry[];
  /** Sesiones terminadas y vivas. */
  sessions: WorkoutSession[];
  habits: Habit[];
  /** Registros vivos de los últimos ~70 días. */
  logs: HabitLog[];
  /** Primer día de uso: evita debuffs a un personaje recién creado. */
  startedOn: ISODate;
}

export type EffectId = "iron_fury" | "optimal_hydration" | "unstoppable_streak" | "rusty_mind" | "atrophy";

export interface ActiveEffect {
  id: EffectId;
  kind: "buff" | "debuff";
  name: string;
  /** Qué hace. */
  effect: string;
  /** Qué lo activó. */
  cause: string;
  bonus: { attribute: Attribute | "ALL"; pct: number } | null;
}

export interface CharacterState {
  totals: Record<Attribute, number>;
  level: LevelProgress;
  attributes: Record<Attribute, LevelProgress>;
  /** XP de los últimos 30 días por atributo (base de la clase). */
  recentXp: Record<Attribute, number>;
  characterClass: CharacterClass;
  effects: ActiveEffect[];
  /** Racha Imparable activa: la barra principal se pinta como Rested XP. */
  rested: boolean;
}

const zeroByAttribute = (): Record<Attribute, number> => ({ STR: 0, AGI: 0, INT: 0, STA: 0, WIL: 0 });

const WATER_NAME = /agua|hidrat|water/i;
const WATER_UNIT = /^(ml|l|litros?|vasos?)$/i;

export function isWaterHabit(habit: Habit): boolean {
  return WATER_NAME.test(habit.name) || (habit.unit != null && WATER_UNIT.test(habit.unit.trim()));
}

type DayResult = "yes" | "skip" | "no";

/** Días seguidos que cumplen `check`, contando hacia atrás desde hoy. Hoy sin cumplir no rompe. */
function consecutiveDays(today: ISODate, check: (date: ISODate) => DayResult, limit = 60): number {
  let count = 0;
  for (let i = 0; i < limit; i++) {
    const date = addDays(today, -i);
    const result = check(date);
    if (result === "yes") count++;
    else if (result === "skip" || i === 0) continue;
    else break;
  }
  return count;
}

export function computeEffects(input: CharacterInput, index: LogIndex = indexLogs(input.logs)): ActiveEffect[] {
  const { today, nowMs, sessions, habits, ledger, startedOn } = input;
  const effects: ActiveEffect[] = [];

  // Furia del Hierro: 3+ entrenos en los últimos 7 días.
  const weekWorkouts = sessions.filter(
    (s) => s.finished_at && nowMs - Date.parse(s.finished_at) <= 7 * DAY_MS,
  ).length;
  if (weekWorkouts >= 3) {
    effects.push({
      id: "iron_fury",
      kind: "buff",
      name: "Furia del Hierro",
      effect: "+10% XP de Fuerza",
      cause: `${weekWorkouts} entrenos en los últimos 7 días`,
      bonus: { attribute: "STR", pct: 10 },
    });
  }

  // Hidratación Óptima: 5+ días seguidos cumpliendo el hábito de agua.
  const water = habits.filter((h) => h.is_active && isWaterHabit(h));
  if (water.length > 0) {
    const streak = consecutiveDays(today, (date) => {
      const logs = water.map((h) => getLogFor(index, h.id, date));
      if (logs.some((l) => l?.completed)) return "yes";
      if (logs.some((l) => l?.is_frozen)) return "skip";
      return "no";
    });
    if (streak >= 5) {
      effects.push({
        id: "optimal_hydration",
        kind: "buff",
        name: "Hidratación Óptima",
        effect: "+10% XP de Aguante",
        cause: `${streak} días seguidos cumpliendo «${water[0].name}»`,
        bonus: { attribute: "STA", pct: 10 },
      });
    }
  }

  // Racha Imparable (Rested XP): 3+ días seguidos con ≥ 80% de hábitos.
  const streak = consecutiveDays(today, (date) => {
    const ratio = completionRatio(dayCompletion(habits, index, date));
    if (ratio === null) return "skip";
    return ratio >= 0.8 ? "yes" : "no";
  });
  if (streak >= 3) {
    effects.push({
      id: "unstoppable_streak",
      kind: "buff",
      name: "Racha Imparable",
      effect: "+10% XP en todos los atributos (Rested XP)",
      cause: `${streak} días seguidos completando al menos el 80% de tus hábitos`,
      bonus: { attribute: "ALL", pct: 10 },
    });
  }

  // Debuffs: solo visuales, nunca restan XP.
  const lastByAttribute = new Map<Attribute, string>();
  for (const entry of ledger) {
    const prev = lastByAttribute.get(entry.attribute);
    if (!prev || entry.created_at > prev) lastByAttribute.set(entry.attribute, entry.created_at);
  }
  const idleDays = (attribute: Attribute) => {
    const last = lastByAttribute.get(attribute);
    return diffDays(today, last ? localDateOf(last) : startedOn);
  };

  const intIdle = idleDays("INT");
  if (intIdle >= 4) {
    effects.push({
      id: "rusty_mind",
      kind: "debuff",
      name: "Mente Oxidada",
      effect: "Solo visual. Desaparece en cuanto sumes XP de Intelecto.",
      cause: `${intIdle} días sin XP de ${ATTRIBUTE_META.INT.label}`,
      bonus: null,
    });
  }

  const strIdle = idleDays("STR");
  if (strIdle >= 6) {
    effects.push({
      id: "atrophy",
      kind: "debuff",
      name: "Atrofia",
      effect: "Solo visual. Desaparece al entrenar o sumar XP de Fuerza.",
      cause: `${strIdle} días sin XP de ${ATTRIBUTE_META.STR.label}`,
      bonus: null,
    });
  }

  return effects;
}

/** Multiplicador de XP para un atributo según los buffs activos (los bonos se suman). */
export function xpMultiplier(effects: ActiveEffect[], attribute: Attribute): number {
  const pct = effects.reduce(
    (sum, e) => (e.bonus && (e.bonus.attribute === "ALL" || e.bonus.attribute === attribute) ? sum + e.bonus.pct : sum),
    0,
  );
  return 1 + pct / 100;
}

export function computeCharacter(input: CharacterInput): CharacterState {
  const totals = zeroByAttribute();
  const recentXp = zeroByAttribute();
  const recentFrom = input.nowMs - 30 * DAY_MS;

  for (const entry of input.ledger) {
    totals[entry.attribute] += entry.amount;
    if (Date.parse(entry.created_at) >= recentFrom) recentXp[entry.attribute] += entry.amount;
  }

  const totalXp = ATTRIBUTES.reduce((sum, a) => sum + totals[a], 0);
  const attributes = Object.fromEntries(ATTRIBUTES.map((a) => [a, levelFromXp(totals[a])])) as Record<
    Attribute,
    LevelProgress
  >;
  const effects = computeEffects(input);

  return {
    totals,
    level: levelFromXp(totalXp),
    attributes,
    recentXp,
    characterClass: determineClass(recentXp),
    effects,
    rested: effects.some((e) => e.id === "unstoppable_streak"),
  };
}
