import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import {
  detectStall,
  setVolume,
  suggestProgression,
  targetsFor,
  type ProgressionSuggestion,
  type ProgressionTargets,
  type StallInfo,
} from "@/lib/gym/progression";
import {
  getActiveSession,
  getExerciseHistory,
  getHistoricalBest,
  getPreviousPerformance,
  type PreviousPerformance,
} from "@/lib/gym/workout";
import type { Exercise, TemplateExercise, WorkoutSession, WorkoutSet } from "@/types/db";

export interface ActiveExercise {
  exercise: Exercise;
  sets: WorkoutSet[];
  templateExercise: TemplateExercise | undefined;
  targets: ProgressionTargets;
  previous: PreviousPerformance | null;
  suggestion: ProgressionSuggestion;
  historicalBest: number | null;
  /** Aviso de estancamiento (null si progresa o no hay historial suficiente). */
  stall: StallInfo | null;
}

export interface ActiveWorkout {
  session: WorkoutSession;
  exercises: ActiveExercise[];
  completedSets: number;
  totalSets: number;
  volume: number;
}

const MISSING_EXERCISE: Omit<Exercise, "id"> = {
  user_id: null,
  created_at: "",
  updated_at: "",
  deleted_at: null,
  name: "Ejercicio eliminado",
  muscle_group: "chest",
  secondary_muscles: [],
  equipment_type: "machine",
  weight_mode: "total",
  image_url: null,
  pinned_notes: null,
  is_custom: true,
};

/** Todo lo que pinta la pantalla de entreno activo, en una sola lectura reactiva. */
export async function loadActiveWorkout(): Promise<ActiveWorkout | null> {
  const session = await getActiveSession();
  if (!session) return null;

  const sets = (await db.workout_sets.where("session_id").equals(session.id).filter(alive).toArray()).sort(
    (a, b) => a.set_order - b.set_order,
  );
  const tes = session.template_id
    ? await db.template_exercises.where("template_id").equals(session.template_id).filter(alive).toArray()
    : [];

  const groups = new Map<string, WorkoutSet[]>();
  for (const set of sets) {
    const group = groups.get(set.exercise_id);
    if (group) group.push(set);
    else groups.set(set.exercise_id, [set]);
  }

  const exercises: ActiveExercise[] = [];
  for (const [exerciseId, group] of groups) {
    const exercise = (await db.exercises.get(exerciseId)) ?? { ...MISSING_EXERCISE, id: exerciseId };
    const templateExercise = tes.find((t) => t.exercise_id === exerciseId);
    const targets = targetsFor(exercise, templateExercise);
    const previous = await getPreviousPerformance(exerciseId, session.id);
    exercises.push({
      exercise,
      sets: group,
      templateExercise,
      targets,
      previous,
      suggestion: suggestProgression(previous?.working ?? [], targets),
      historicalBest: await getHistoricalBest(exerciseId, session.id),
      stall: detectStall(await getExerciseHistory(exerciseId, session.id), targets.increment),
    });
  }

  const completed = sets.filter((s) => s.completed_at);
  const volume = completed
    .filter((s) => s.set_type === "working")
    .reduce((sum, s) => sum + setVolume(s, exercises.find((e) => e.exercise.id === s.exercise_id)?.exercise), 0);

  return { session, exercises, completedSets: completed.length, totalSets: sets.length, volume };
}
