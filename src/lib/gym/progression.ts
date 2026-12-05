import { EQUIPMENT_DEFAULTS } from "@/lib/constants";
import { formatWeight, round2 } from "@/lib/format";
import type { Exercise, TemplateExercise, WorkoutSet, WorkoutTemplate } from "@/types/db";

/** 1RM estimado (Epley): peso × (1 + reps / 30). */
export function epley1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  return round2(weight * (1 + reps / 30));
}

/** Multiplicador de volumen: con mancuernas el peso es por mano. */
export function volumeFactor(exercise: Pick<Exercise, "weight_mode"> | undefined): number {
  return exercise?.weight_mode === "per_hand" ? 2 : 1;
}

export function setVolume(set: Pick<WorkoutSet, "weight" | "reps">, exercise: Pick<Exercise, "weight_mode"> | undefined): number {
  return set.weight * set.reps * volumeFactor(exercise);
}

export interface ProgressionTargets {
  repsMin: number;
  repsMax: number;
  increment: number;
  restSeconds: number;
  sets: number;
}

/** Objetivos del ejercicio: los de la plantilla o, si es un ejercicio suelto, los del material. */
export function targetsFor(exercise: Exercise | undefined, te: TemplateExercise | undefined): ProgressionTargets {
  if (te) {
    return {
      repsMin: te.target_reps_min,
      repsMax: te.target_reps_max,
      increment: te.weight_increment,
      restSeconds: te.rest_seconds,
      sets: te.target_sets,
    };
  }
  const d = EQUIPMENT_DEFAULTS[exercise?.equipment_type ?? "machine"];
  return { repsMin: d.repsMin, repsMax: d.repsMax, increment: d.increment, restSeconds: d.rest, sets: 3 };
}

export type SuggestionKind = "first" | "increase" | "maintain" | "reach_min" | "bodyweight_up";

export interface ProgressionSuggestion {
  kind: SuggestionKind;
  /** Peso propuesto para las series efectivas (null si no hay referencia). */
  weight: number | null;
  /** Reps propuestas por defecto. */
  reps: number;
  text: string;
}

/**
 * Doble progresión (spec §4.A.2): si en la última sesión todas las series
 * efectivas llegaron al máximo del rango, sube el peso y vuelve al mínimo de
 * reps; si quedaron dentro del rango, mantiene el peso y busca más reps.
 */
export function suggestProgression(previousWorking: WorkoutSet[], targets: ProgressionTargets): ProgressionSuggestion {
  const { repsMin, repsMax, increment } = targets;
  if (previousWorking.length === 0) {
    return {
      kind: "first",
      weight: null,
      reps: repsMin,
      text: `Primera vez: elige un peso que te permita ${repsMin}–${repsMax} reps`,
    };
  }

  const lastWeight = Math.max(...previousWorking.map((s) => s.weight));
  const allAtMax = previousWorking.every((s) => s.reps >= repsMax);
  const allAtMin = previousWorking.every((s) => s.reps >= repsMin);

  if (allAtMax) {
    if (lastWeight === 0) {
      return {
        kind: "bodyweight_up",
        weight: 0,
        reps: repsMax + 1,
        text: `Rango dominado: añade lastre o supera ${repsMax} reps`,
      };
    }
    const next = round2(lastWeight + increment);
    return { kind: "increase", weight: next, reps: repsMin, text: `Subir a ${formatWeight(next)} kg × ${repsMin} reps` };
  }

  if (allAtMin) {
    return {
      kind: "maintain",
      weight: lastWeight,
      reps: repsMin,
      text: `Mantener ${formatWeight(lastWeight)} kg y superar reps anteriores`,
    };
  }

  return {
    kind: "reach_min",
    weight: lastWeight,
    reps: repsMin,
    text: `Mantener ${formatWeight(lastWeight)} kg y llegar a ${repsMin} reps en todas`,
  };
}

/**
 * Cola rotativa: la rutina siguiente a la del último entreno terminado (por
 * `order_index`); tras la última vuelve a la primera.
 */
export function nextTemplate(
  templates: WorkoutTemplate[],
  lastTemplateId: string | null,
): WorkoutTemplate | null {
  const active = templates.filter((t) => !t.deleted_at && t.is_active).sort((a, b) => a.order_index - b.order_index);
  if (active.length === 0) return null;
  const last = lastTemplateId ? templates.find((t) => t.id === lastTemplateId) : undefined;
  if (!last) return active[0];
  return active.find((t) => t.order_index > last.order_index) ?? active[0];
}

/** Sesiones seguidas sin superar el mejor 1RM a partir de las cuales se avisa. */
export const STALL_SESSIONS = 3;

export interface SessionBest {
  /** Mejor 1RM estimado de la sesión (series efectivas). */
  e1rm: number;
  /** Peso más alto de las series efectivas. */
  topWeight: number;
}

export interface StallInfo {
  /** Sesiones recientes seguidas sin superar la mejor marca. */
  sessions: number;
  best: number;
  /** Peso de descarga sugerido (−10 % del último peso, redondeado al incremento). */
  deloadWeight: number;
}

/**
 * Estancamiento: las últimas `STALL_SESSIONS` sesiones (o más) no superan el
 * mejor 1RM estimado anterior. Si la última sesión ya fue de descarga (peso
 * ≤ 92 % del de la racha), no avisa: se está aplicando el consejo.
 * `history` va en orden cronológico.
 */
export function detectStall(history: SessionBest[], increment: number): StallInfo | null {
  let best = -Infinity;
  let lastRecord = -1;
  history.forEach((h, i) => {
    if (h.e1rm > best + 0.001) {
      best = h.e1rm;
      lastRecord = i;
    }
  });
  const sessions = history.length - 1 - lastRecord;
  if (lastRecord < 0 || sessions < STALL_SESSIONS) return null;

  const last = history[history.length - 1];
  if (last.topWeight <= 0) return null;
  const stretch = history.slice(lastRecord);
  const heaviest = Math.max(...stretch.map((h) => h.topWeight));
  if (last.topWeight <= heaviest * 0.92) return null;

  const step = increment > 0 ? increment : 1;
  const deloadWeight = round2(Math.max(step, Math.round((last.topWeight * 0.9) / step) * step));
  return { sessions, best, deloadWeight };
}
