import { weightOn } from "@/lib/body/weight";
import { epley1RM, volumeFactor } from "@/lib/gym/progression";
import type { BodyWeight, Exercise, ISODate, WorkoutSet } from "@/types/db";

/** Más allá de ~15 reps la estimación del 1RM pierde fiabilidad. */
export const RELATIVE_MAX_REPS = 15;

export interface RelativeStrengthRow {
  id: string;
  name: string;
  ratio: number;
  /** 1RM estimado total (con mancuernas, la suma de las dos). */
  e1rm: number;
  bodyWeight: number;
  date: ISODate;
  perHand: boolean;
}

/**
 * Fuerza relativa por ejercicio: el mejor 1RM estimado ÷ el peso corporal del
 * día de la serie. Solo barra y mancuernas (en máquinas y poleas el peso no es
 * comparable). `sets`: series efectivas completadas; `from`: fecha mínima.
 */
export function relativeStrength(
  sets: WorkoutSet[],
  sessionDate: Map<string, ISODate>,
  exercises: Map<string, Exercise>,
  bodyWeights: BodyWeight[],
  from: ISODate | null,
): RelativeStrengthRow[] {
  if (bodyWeights.length === 0) return [];
  const best = new Map<string, RelativeStrengthRow>();
  for (const s of sets) {
    const exercise = exercises.get(s.exercise_id);
    if (!exercise || (exercise.equipment_type !== "barbell" && exercise.equipment_type !== "dumbbell")) continue;
    if (s.set_type !== "working" || s.reps > RELATIVE_MAX_REPS || s.weight <= 0) continue;
    const date = sessionDate.get(s.session_id);
    if (!date || (from && date < from)) continue;
    const bodyWeight = weightOn(bodyWeights, date);
    if (!bodyWeight) continue;
    const e1rm = (s.estimated_1rm ?? epley1RM(s.weight, s.reps)) * volumeFactor(exercise);
    const ratio = e1rm / bodyWeight;
    const current = best.get(exercise.id);
    if (!current || ratio > current.ratio) {
      best.set(exercise.id, {
        id: exercise.id,
        name: exercise.name,
        ratio,
        e1rm,
        bodyWeight,
        date,
        perHand: exercise.weight_mode === "per_hand",
      });
    }
  }
  return [...best.values()].sort((a, b) => b.ratio - a.ratio);
}
