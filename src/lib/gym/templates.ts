import { EQUIPMENT_DEFAULTS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive, insertRow, insertRows, softDeleteRows, updateRow, type RowPatch } from "@/lib/db/repo";
import { seedExerciseId } from "@/lib/seed/exercises";
import type { Exercise, TemplateExercise, UUID, WorkoutTemplate } from "@/types/db";

async function aliveTemplates(): Promise<WorkoutTemplate[]> {
  const rows = await db.workout_templates.filter(alive).toArray();
  return rows.sort((a, b) => a.order_index - b.order_index);
}

async function templateRows(templateId: UUID): Promise<TemplateExercise[]> {
  const rows = await db.template_exercises.where("template_id").equals(templateId).filter(alive).toArray();
  return rows.sort((a, b) => a.order_index - b.order_index);
}

export async function createTemplate(name?: string): Promise<WorkoutTemplate> {
  const templates = await aliveTemplates();
  const order = templates.reduce((max, t) => Math.max(max, t.order_index), -1) + 1;
  return insertRow("workout_templates", {
    name: name ?? `Día ${String.fromCharCode(65 + (templates.length % 26))}`,
    description: null,
    order_index: order,
    is_active: true,
  });
}

export function updateTemplate(id: UUID, patch: RowPatch<"workout_templates">) {
  return updateRow("workout_templates", id, patch);
}

export async function deleteTemplate(id: UUID): Promise<void> {
  const rows = await templateRows(id);
  await softDeleteRows(
    "template_exercises",
    rows.map((r) => r.id),
  );
  await softDeleteRows("workout_templates", [id]);
}

/** Reordena normalizando índices (0, 1, 2…) para que el intercambio siempre surta efecto. */
async function reorder<T extends { id: UUID; order_index: number }>(
  rows: T[],
  id: UUID,
  direction: -1 | 1,
  save: (row: T, index: number) => Promise<unknown>,
): Promise<void> {
  const i = rows.findIndex((r) => r.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= rows.length) return;
  const next = [...rows];
  [next[i], next[j]] = [next[j], next[i]];
  for (const [index, row] of next.entries()) {
    if (row.order_index !== index) await save(row, index);
  }
}

export async function moveTemplate(id: UUID, direction: -1 | 1): Promise<void> {
  await reorder(await aliveTemplates(), id, direction, (row, index) =>
    updateRow("workout_templates", row.id, { order_index: index }),
  );
}

export function defaultsForExercise(exercise: Pick<Exercise, "equipment_type">) {
  const d = EQUIPMENT_DEFAULTS[exercise.equipment_type];
  return {
    target_sets: 3,
    target_reps_min: d.repsMin,
    target_reps_max: d.repsMax,
    weight_increment: d.increment,
    rest_seconds: d.rest,
  };
}

export async function addTemplateExercises(templateId: UUID, exerciseIds: UUID[]): Promise<void> {
  const rows = await templateRows(templateId);
  const present = new Set(rows.map((r) => r.exercise_id));
  let order = rows.reduce((max, r) => Math.max(max, r.order_index), -1);
  const exercises = await db.exercises.bulkGet(exerciseIds);
  await insertRows(
    "template_exercises",
    exercises
      .filter((e): e is Exercise => !!e && !present.has(e.id))
      .map((e) => ({ template_id: templateId, exercise_id: e.id, order_index: ++order, ...defaultsForExercise(e) })),
  );
}

export function updateTemplateExercise(id: UUID, patch: RowPatch<"template_exercises">) {
  return updateRow("template_exercises", id, patch);
}

export function removeTemplateExercise(id: UUID) {
  return softDeleteRows("template_exercises", [id]);
}

export async function moveTemplateExercise(row: TemplateExercise, direction: -1 | 1): Promise<void> {
  await reorder(await templateRows(row.template_id), row.id, direction, (r, index) =>
    updateRow("template_exercises", r.id, { order_index: index }),
  );
}

type PresetItem = [exercise: number, sets: number, repsMin: number, repsMax: number, rest: number];

const EXAMPLE_ROUTINES: { name: string; description: string; items: PresetItem[] }[] = [
  {
    name: "Empuje",
    description: "Pecho, hombro y tríceps",
    items: [
      [1, 4, 6, 8, 150],
      [4, 3, 8, 12, 120],
      [34, 3, 8, 12, 90],
      [35, 3, 12, 15, 60],
      [43, 3, 10, 15, 60],
    ],
  },
  {
    name: "Tirón",
    description: "Espalda, deltoides posterior y bíceps",
    items: [
      [11, 3, 6, 10, 150],
      [13, 3, 8, 10, 120],
      [12, 3, 10, 12, 90],
      [37, 3, 12, 15, 60],
      [40, 3, 10, 12, 60],
    ],
  },
  {
    name: "Pierna",
    description: "Cuádriceps, isquios, glúteo y gemelo",
    items: [
      [21, 4, 6, 8, 180],
      [27, 3, 8, 10, 150],
      [22, 3, 10, 12, 120],
      [28, 3, 10, 15, 90],
      [31, 4, 10, 15, 60],
      [49, 3, 10, 15, 60],
    ],
  },
];

/** Crea una rotación Empuje / Tirón / Pierna con ejercicios del catálogo base. */
export async function createExampleRoutines(): Promise<void> {
  for (const routine of EXAMPLE_ROUTINES) {
    const template = await createTemplate(routine.name);
    await updateRow("workout_templates", template.id, { description: routine.description });
    const exercises = await db.exercises.bulkGet(routine.items.map(([n]) => seedExerciseId(n)));
    await insertRows(
      "template_exercises",
      routine.items.flatMap(([n, sets, min, max, rest], index) => {
        const exercise = exercises[index];
        if (!exercise) return [];
        return [
          {
            template_id: template.id,
            exercise_id: seedExerciseId(n),
            order_index: index,
            target_sets: sets,
            target_reps_min: min,
            target_reps_max: max,
            weight_increment: EQUIPMENT_DEFAULTS[exercise.equipment_type].increment,
            rest_seconds: rest,
          },
        ];
      }),
    );
  }
}
