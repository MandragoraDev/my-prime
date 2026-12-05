import type { EquipmentType, Exercise, MuscleGroup, WeightMode } from "@/types/db";

/**
 * Catálogo base de ejercicios. Se siembra en IndexedDB al primer arranque y en
 * Supabase mediante `supabase/seed.sql` (generado con `npm run db:seed-sql`).
 *
 * Los ids son deterministas para que local y nube compartan la misma clave.
 * NO reordenes ni reutilices números: añade los nuevos al final y sube
 * `SEED_VERSION` en `src/lib/db/seed.ts`.
 *
 * Imágenes: free-exercise-db (github.com/yuhonas/free-exercise-db), dominio público.
 */

export type ExerciseSeed = Pick<
  Exercise,
  "id" | "name" | "muscle_group" | "secondary_muscles" | "equipment_type" | "weight_mode" | "image_url"
>;

const IMAGE_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";

/** Id determinista del ejercicio sembrado número `n`. */
export function seedExerciseId(n: number): string {
  return `e0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

function ex(
  n: number,
  name: string,
  muscle_group: MuscleGroup,
  secondary_muscles: MuscleGroup[],
  equipment_type: EquipmentType,
  imageSlug: string,
  weight_mode: WeightMode = equipment_type === "dumbbell" ? "per_hand" : "total",
): ExerciseSeed {
  return {
    id: seedExerciseId(n),
    name,
    muscle_group,
    secondary_muscles,
    equipment_type,
    weight_mode,
    image_url: `${IMAGE_BASE}/${imageSlug}/0.jpg`,
  };
}

export const EXERCISE_SEED: readonly ExerciseSeed[] = [
  // Pecho
  ex(1, "Press de banca con barra", "chest", ["triceps", "shoulders"], "barbell", "Barbell_Bench_Press_-_Medium_Grip"),
  ex(2, "Press inclinado con barra", "chest", ["shoulders", "triceps"], "barbell", "Barbell_Incline_Bench_Press_-_Medium_Grip"),
  ex(3, "Press de banca con mancuernas", "chest", ["triceps", "shoulders"], "dumbbell", "Dumbbell_Bench_Press"),
  ex(4, "Press inclinado con mancuernas", "chest", ["shoulders", "triceps"], "dumbbell", "Incline_Dumbbell_Press"),
  ex(5, "Aperturas con mancuernas", "chest", ["shoulders"], "dumbbell", "Dumbbell_Flyes"),
  ex(6, "Cruce de poleas", "chest", ["shoulders"], "cable", "Cable_Crossover"),
  ex(7, "Press de pecho en máquina", "chest", ["triceps", "shoulders"], "machine", "Leverage_Chest_Press"),
  ex(8, "Contractor de pecho (pec deck)", "chest", [], "machine", "Butterfly"),
  ex(9, "Fondos en paralelas", "chest", ["triceps", "shoulders"], "bodyweight", "Dips_-_Chest_Version"),
  ex(10, "Flexiones", "chest", ["triceps", "shoulders", "abs"], "bodyweight", "Pushups"),

  // Espalda
  ex(11, "Dominadas", "lats", ["biceps", "upper_back"], "bodyweight", "Pullups"),
  ex(12, "Jalón al pecho", "lats", ["biceps", "upper_back"], "cable", "Wide-Grip_Lat_Pulldown"),
  ex(13, "Remo con barra", "upper_back", ["lats", "biceps", "lower_back"], "barbell", "Bent_Over_Barbell_Row"),
  ex(14, "Remo con mancuerna a una mano", "lats", ["upper_back", "biceps"], "dumbbell", "One-Arm_Dumbbell_Row"),
  ex(15, "Remo sentado en polea", "upper_back", ["lats", "biceps"], "cable", "Seated_Cable_Rows"),
  ex(16, "Remo en máquina", "upper_back", ["lats", "biceps"], "machine", "Leverage_Iso_Row"),
  ex(17, "Pullover en polea alta", "lats", [], "cable", "Straight-Arm_Pulldown"),
  ex(18, "Peso muerto convencional", "lower_back", ["glutes", "hamstrings", "traps", "quads"], "barbell", "Barbell_Deadlift"),
  ex(19, "Encogimientos con mancuernas", "traps", ["forearms"], "dumbbell", "Dumbbell_Shrug"),
  ex(20, "Hiperextensiones", "lower_back", ["glutes", "hamstrings"], "bodyweight", "Hyperextensions_Back_Extensions"),

  // Pierna
  ex(21, "Sentadilla con barra", "quads", ["glutes", "hamstrings", "lower_back"], "barbell", "Barbell_Squat"),
  ex(22, "Prensa de piernas", "quads", ["glutes", "hamstrings"], "machine", "Leg_Press"),
  ex(23, "Sentadilla hack", "quads", ["glutes"], "machine", "Hack_Squat"),
  ex(24, "Sentadilla búlgara con mancuernas", "quads", ["glutes", "hamstrings"], "dumbbell", "Split_Squat_with_Dumbbells"),
  ex(25, "Zancadas con mancuernas", "quads", ["glutes", "hamstrings"], "dumbbell", "Dumbbell_Lunges"),
  ex(26, "Extensión de cuádriceps", "quads", [], "machine", "Leg_Extensions"),
  ex(27, "Peso muerto rumano", "hamstrings", ["glutes", "lower_back"], "barbell", "Romanian_Deadlift"),
  ex(28, "Curl femoral tumbado", "hamstrings", ["calves"], "machine", "Lying_Leg_Curls"),
  ex(29, "Curl femoral sentado", "hamstrings", [], "machine", "Seated_Leg_Curl"),
  ex(30, "Hip thrust con barra", "glutes", ["hamstrings"], "barbell", "Barbell_Hip_Thrust"),
  ex(31, "Elevación de talones de pie", "calves", [], "machine", "Standing_Calf_Raises"),
  ex(32, "Elevación de talones sentado", "calves", [], "machine", "Seated_Calf_Raise"),

  // Hombros
  ex(33, "Press militar con barra", "shoulders", ["triceps", "traps"], "barbell", "Standing_Military_Press"),
  ex(34, "Press de hombro con mancuernas", "shoulders", ["triceps"], "dumbbell", "Dumbbell_Shoulder_Press"),
  ex(35, "Elevaciones laterales con mancuernas", "shoulders", ["traps"], "dumbbell", "Side_Lateral_Raise"),
  ex(36, "Elevaciones laterales en polea", "shoulders", [], "cable", "Cable_Seated_Lateral_Raise"),
  ex(37, "Face pull", "rear_delts", ["upper_back", "traps"], "cable", "Face_Pull"),
  ex(38, "Pájaros con mancuernas", "rear_delts", ["upper_back"], "dumbbell", "Reverse_Flyes"),

  // Brazos
  ex(39, "Curl con barra", "biceps", ["forearms"], "barbell", "Barbell_Curl"),
  ex(40, "Curl con mancuernas", "biceps", ["forearms"], "dumbbell", "Dumbbell_Bicep_Curl"),
  ex(41, "Curl martillo", "biceps", ["forearms"], "dumbbell", "Hammer_Curls"),
  ex(42, "Curl predicador (banco Scott)", "biceps", [], "barbell", "Preacher_Curl"),
  ex(43, "Extensión de tríceps en polea", "triceps", [], "cable", "Triceps_Pushdown"),
  ex(44, "Extensión de tríceps sobre la cabeza en polea", "triceps", [], "cable", "Cable_Rope_Overhead_Triceps_Extension"),
  ex(45, "Press francés con barra Z", "triceps", [], "barbell", "EZ-Bar_Skullcrusher"),
  // Una sola mancuerna sujeta con ambas manos: el peso es el total.
  ex(46, "Extensión de tríceps con mancuerna sobre la cabeza", "triceps", [], "dumbbell", "Standing_Dumbbell_Triceps_Extension", "total"),
  ex(47, "Press de banca agarre cerrado", "triceps", ["chest", "shoulders"], "barbell", "Close-Grip_Barbell_Bench_Press"),

  // Core
  ex(48, "Crunch en polea", "abs", [], "cable", "Cable_Crunch"),
  ex(49, "Elevaciones de piernas colgado", "abs", [], "bodyweight", "Hanging_Leg_Raise"),
  ex(50, "Rueda abdominal", "abs", [], "bodyweight", "Ab_Roller"),
];
