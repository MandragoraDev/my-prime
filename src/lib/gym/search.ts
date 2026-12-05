import { MUSCLE_GROUP_META, type BodyRegion } from "@/lib/constants";
import type { Exercise } from "@/types/db";

/** Minúsculas y sin tildes: "Bíceps" encuentra "biceps". */
export function normalizeText(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

export type ExerciseFilter = BodyRegion | "all" | "custom";

export function matchesExercise(exercise: Exercise, query: string, filter: ExerciseFilter): boolean {
  if (filter === "custom" && !exercise.is_custom) return false;
  if (filter !== "all" && filter !== "custom" && MUSCLE_GROUP_META[exercise.muscle_group].region !== filter) return false;
  const q = normalizeText(query);
  if (!q) return true;
  const haystack = normalizeText(
    [
      exercise.name,
      MUSCLE_GROUP_META[exercise.muscle_group].label,
      ...exercise.secondary_muscles.map((m) => MUSCLE_GROUP_META[m].label),
    ].join(" "),
  );
  return q.split(/\s+/).every((word) => haystack.includes(word));
}
