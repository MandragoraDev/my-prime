/** XP necesaria para pasar del nivel L al L+1: ⌊100 · L^1.3⌋ (spec §4.C.1). */
export function xpToNextLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.3));
}

export interface LevelProgress {
  level: number;
  /** XP acumulada dentro del nivel actual. */
  current: number;
  /** XP que pide el nivel actual para subir. */
  next: number;
  total: number;
  /** 0–1 */
  ratio: number;
}

/** Nivel a partir de la XP total. Sirve para cada atributo y para el personaje. */
export function levelFromXp(totalXp: number): LevelProgress {
  const total = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = total;
  while (remaining >= xpToNextLevel(level)) {
    remaining -= xpToNextLevel(level);
    level++;
  }
  const next = xpToNextLevel(level);
  return { level, current: remaining, next, total, ratio: remaining / next };
}

/** Niveles del personaje y de cada atributo (lo que celebra el LevelUpWatcher). */
export type LevelMap = Record<"STR" | "AGI" | "INT" | "STA" | "WIL" | "CHAR", number>;

/** Clave de `meta` con los últimos niveles ya celebrados. */
export const SEEN_LEVELS_KEY = "seen_levels";

export function levelMapFromLedger(entries: Iterable<{ attribute: string; amount: number; deleted_at: string | null }>): LevelMap {
  const totals = { STR: 0, AGI: 0, INT: 0, STA: 0, WIL: 0 };
  for (const entry of entries) {
    if (entry.deleted_at || !(entry.attribute in totals)) continue;
    totals[entry.attribute as keyof typeof totals] += entry.amount;
  }
  const sum = totals.STR + totals.AGI + totals.INT + totals.STA + totals.WIL;
  return {
    CHAR: levelFromXp(sum).level,
    STR: levelFromXp(totals.STR).level,
    AGI: levelFromXp(totals.AGI).level,
    INT: levelFromXp(totals.INT).level,
    STA: levelFromXp(totals.STA).level,
    WIL: levelFromXp(totals.WIL).level,
  };
}
