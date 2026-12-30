"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowLeft, ArrowUp, Play, Plus, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ExercisePicker } from "@/components/gym/exercise-picker";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { EmptyState } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Input, Select, Stepper, Switch, Textarea } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { useStartWorkout } from "@/hooks/use-gym";
import { MUSCLE_GROUP_META, REST_OPTIONS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatWeight } from "@/lib/format";
import {
  addTemplateExercises,
  deleteTemplate,
  moveTemplateExercise,
  removeTemplateExercise,
  updateTemplate,
  updateTemplateExercise,
} from "@/lib/gym/templates";
import type { Exercise, TemplateExercise, WorkoutTemplate } from "@/types/db";

/** Editor de una rutina (`/gym/rutina?id=…`). Cada cambio se guarda al instante en IndexedDB. */
export function RoutineEditor() {
  const id = useSearchParams().get("id");
  const data = useLiveQuery(async () => {
    if (!id) return null;
    const template = await db.workout_templates.get(id);
    if (!alive(template)) return null;
    const rows = (await db.template_exercises.where("template_id").equals(id).filter(alive).toArray()).sort(
      (a, b) => a.order_index - b.order_index,
    );
    const exercises = await db.exercises.bulkGet(rows.map((r) => r.exercise_id));
    return { template, items: rows.map((row, i) => ({ row, exercise: exercises[i] })) };
  }, [id]);

  if (data === undefined) return <div className="h-48 animate-pulse rounded-xl bg-hud-panel" />;
  if (data === null) {
    return (
      <EmptyState title="Rutina no encontrada" action={<Link href="/gym" className="text-sm text-hud-accent">Volver al gym</Link>}>
        Puede que se haya eliminado.
      </EmptyState>
    );
  }
  return <Editor key={data.template.id} template={data.template} items={data.items} />;
}

function Editor({
  template,
  items,
}: {
  template: WorkoutTemplate;
  items: { row: TemplateExercise; exercise: Exercise | undefined }[];
}) {
  const router = useRouter();
  const start = useStartWorkout();
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description ?? "");
  const [picking, setPicking] = useState(false);

  const saveName = () => {
    const next = name.trim();
    if (!next) {
      setName(template.name);
      return;
    }
    if (next !== template.name) void updateTemplate(template.id, { name: next });
  };

  const remove = async () => {
    const ok = await confirmAction({
      title: "Eliminar rutina",
      message: `«${template.name}» saldrá de la cola rotativa. Las sesiones ya registradas se conservan.`,
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    await deleteTemplate(template.id);
    toast({ title: "Rutina eliminada" });
    router.replace("/gym");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/gym" className="-ml-2 grid size-9 place-items-center rounded-lg text-hud-muted hover:bg-hud-raised" aria-label="Volver a rutinas">
          <ArrowLeft className="size-5" />
        </Link>
        <p className="font-display text-xs font-semibold tracking-wider text-hud-muted">Editar rutina</p>
      </div>

      <Panel className="space-y-3">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          aria-label="Nombre de la rutina"
          className="h-11 text-lg font-semibold"
        />
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => {
            const next = description.trim() || null;
            if (next !== template.description) void updateTemplate(template.id, { description: next });
          }}
          placeholder="Descripción (opcional): foco, notas…"
          aria-label="Descripción"
          className="min-h-14"
        />
        <Switch
          checked={template.is_active}
          onChange={(checked) => void updateTemplate(template.id, { is_active: checked })}
          label="Activa en la cola rotativa"
          description="Las rutinas pausadas no se proponen como siguiente entreno."
        />
      </Panel>

      <section className="space-y-2">
        <h2 className="font-display text-xs font-semibold tracking-wider text-hud-muted">
          Ejercicios · {items.length}
        </h2>
        {items.length === 0 && (
          <p className="rounded-xl border border-dashed border-hud-border p-5 text-center text-sm text-hud-muted">
            Añade los ejercicios de esta rutina. Podrás ajustar series, rango de reps, incremento y descanso.
          </p>
        )}
        <ol className="space-y-2">
          {items.map(({ row, exercise }, index) => (
            <TemplateExerciseCard
              key={row.id}
              row={row}
              exercise={exercise}
              isFirst={index === 0}
              isLast={index === items.length - 1}
            />
          ))}
        </ol>
        <Button className="w-full" onClick={() => setPicking(true)}>
          <Plus /> Añadir ejercicios
        </Button>
      </section>

      <div className="flex gap-2 pt-2">
        <Button variant="danger" size="lg" onClick={remove} aria-label="Eliminar rutina">
          <Trash2 />
        </Button>
        <Button variant="primary" size="lg" className="flex-1" disabled={items.length === 0} onClick={() => void start(template.id)}>
          <Play /> Iniciar esta rutina
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        excludeIds={items.map((i) => i.row.exercise_id)}
        onConfirm={(ids) => addTemplateExercises(template.id, ids)}
      />
    </div>
  );
}

function TemplateExerciseCard({
  row,
  exercise,
  isFirst,
  isLast,
}: {
  row: TemplateExercise;
  exercise: Exercise | undefined;
  isFirst: boolean;
  isLast: boolean;
}) {
  const update = (patch: Partial<TemplateExercise>) => void updateTemplateExercise(row.id, patch);

  return (
    <li className="rounded-xl border border-hud-border bg-hud-panel p-3">
      <div className="flex items-center gap-3">
        <ExerciseThumb src={exercise?.image_url ?? null} alt="" className="size-11 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{exercise?.name ?? "Ejercicio eliminado"}</p>
          <p className="text-xs text-hud-dim">{exercise ? MUSCLE_GROUP_META[exercise.muscle_group].label : "—"}</p>
        </div>
        <div className="flex items-center">
          <Button size="icon-sm" variant="ghost" disabled={isFirst} onClick={() => void moveTemplateExercise(row, -1)} aria-label="Subir">
            <ArrowUp />
          </Button>
          <Button size="icon-sm" variant="ghost" disabled={isLast} onClick={() => void moveTemplateExercise(row, 1)} aria-label="Bajar">
            <ArrowDown />
          </Button>
          <Button size="icon-sm" variant="ghost" onClick={() => void removeTemplateExercise(row.id)} aria-label="Quitar de la rutina">
            <X />
          </Button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-4">
        <Setting label="Series">
          <Stepper label="series" value={row.target_sets} min={1} max={10} onChange={(v) => update({ target_sets: v })} />
        </Setting>
        <Setting label="Descanso">
          <Select
            aria-label="Descanso entre series"
            value={row.rest_seconds}
            onChange={(e) => update({ rest_seconds: Number(e.target.value) })}
            className="h-9"
          >
            {[...new Set([...REST_OPTIONS, row.rest_seconds])]
              .sort((a, b) => a - b)
              .map((s) => (
                <option key={s} value={s}>
                  {s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`}
                </option>
              ))}
          </Select>
        </Setting>
        <Setting label="Reps mín.">
          <Stepper
            label="repeticiones mínimas"
            value={row.target_reps_min}
            min={1}
            max={50}
            onChange={(v) => update({ target_reps_min: v, target_reps_max: Math.max(v, row.target_reps_max) })}
          />
        </Setting>
        <Setting label="Reps máx.">
          <Stepper
            label="repeticiones máximas"
            value={row.target_reps_max}
            min={row.target_reps_min}
            max={60}
            onChange={(v) => update({ target_reps_max: v })}
          />
        </Setting>
        <Setting label="Incremento" className="col-span-2">
          <Stepper
            label="incremento de peso"
            value={row.weight_increment}
            min={0.5}
            max={20}
            step={0.5}
            format={(v) => `${formatWeight(v)} kg`}
            onChange={(v) => update({ weight_increment: v })}
          />
        </Setting>
      </div>
    </li>
  );
}

function Setting({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <p className="mb-1 text-[11px] text-hud-dim">{label}</p>
      {children}
    </div>
  );
}
