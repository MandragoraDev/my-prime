"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Pencil, Pin, Trophy } from "lucide-react";
import { useState } from "react";
import { ExerciseFormSheet } from "@/components/gym/exercise-form";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { EQUIPMENT_LABEL, MUSCLE_GROUP_META, WEIGHT_MODE_LABEL } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatDayMonthYear, localDateOf } from "@/lib/dates";
import { formatNumber, formatWeight } from "@/lib/format";
import { updateExercise } from "@/lib/gym/exercises";
import { epley1RM } from "@/lib/gym/progression";
import type { Exercise, UUID, WorkoutSet } from "@/types/db";

/** Ficha del ejercicio: imagen, músculos, notas fijadas editables y marcas personales. */
export function ExerciseDetailSheet({ exerciseId, onClose }: { exerciseId: UUID | null; onClose: () => void }) {
  const exercise = useLiveQuery(async () => (exerciseId ? db.exercises.get(exerciseId) : undefined), [exerciseId]);
  const [editing, setEditing] = useState(false);

  return (
    <>
      <Sheet open={exerciseId !== null && !editing} onClose={onClose} title={exercise?.name ?? "Ejercicio"}>
        {exercise && <ExerciseDetail key={exercise.id} exercise={exercise} onEdit={() => setEditing(true)} />}
      </Sheet>
      <ExerciseFormSheet open={editing} onClose={() => setEditing(false)} exercise={exercise} />
    </>
  );
}

function ExerciseDetail({ exercise, onEdit }: { exercise: Exercise; onEdit: () => void }) {
  const [notes, setNotes] = useState(exercise.pinned_notes ?? "");
  const stats = useLiveQuery(async () => {
    const sets = await db.workout_sets
      .where("exercise_id")
      .equals(exercise.id)
      .filter((s) => alive(s) && !!s.completed_at && s.set_type === "working")
      .toArray();
    const bySession = new Map<string, WorkoutSet[]>();
    for (const s of sets) bySession.set(s.session_id, [...(bySession.get(s.session_id) ?? []), s]);
    const e1rm = (s: WorkoutSet) => s.estimated_1rm ?? epley1RM(s.weight, s.reps);
    const best = sets.reduce<WorkoutSet | null>((b, s) => (!b || e1rm(s) > e1rm(b) ? s : b), null);
    const heaviest = sets.reduce<WorkoutSet | null>((b, s) => (!b || s.weight > b.weight ? s : b), null);
    const recent = [...bySession.values()]
      .map((group) => group.reduce((b, s) => (e1rm(s) > e1rm(b) ? s : b)))
      .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""))
      .slice(0, 5);
    return { best, heaviest, sessions: bySession.size, recent, e1rm };
  }, [exercise.id]);

  const unit = exercise.weight_mode === "per_hand" ? "kg/mano" : "kg";

  return (
    <div className="space-y-4">
      <ExerciseThumb src={exercise.image_url} alt={exercise.name} className="aspect-[4/3] w-full rounded-xl" />

      <div className="flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-md bg-hud-raised px-2 py-1 font-medium">{MUSCLE_GROUP_META[exercise.muscle_group].label}</span>
        {exercise.secondary_muscles.map((m) => (
          <span key={m} className="rounded-md border border-hud-border px-2 py-1 text-hud-muted">
            {MUSCLE_GROUP_META[m].label}
          </span>
        ))}
        <span className="rounded-md border border-hud-border px-2 py-1 text-hud-muted">
          {EQUIPMENT_LABEL[exercise.equipment_type]} · {WEIGHT_MODE_LABEL[exercise.weight_mode]}
        </span>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={`notes-${exercise.id}`} className="flex items-center gap-1.5 text-xs font-medium text-hud-muted">
          <Pin className="size-3.5" aria-hidden /> Notas fijadas
        </label>
        <Textarea
          id={`notes-${exercise.id}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            const next = notes.trim() || null;
            if (next !== exercise.pinned_notes) void updateExercise(exercise.id, { pinned_notes: next });
          }}
          placeholder="Banco inclinación 3, agarre neutro…"
        />
      </div>

      {stats && (
        <div className="space-y-3">
          <dl className="grid grid-cols-3 gap-2">
            <Stat label="1RM estimado" value={stats.best ? `${formatNumber(stats.e1rm(stats.best), 1)}` : "—"} unit={stats.best ? unit : undefined} />
            <Stat
              label="Peso máximo"
              value={stats.heaviest ? formatWeight(stats.heaviest.weight) : "—"}
              unit={stats.heaviest ? unit : undefined}
            />
            <Stat label="Sesiones" value={String(stats.sessions)} />
          </dl>
          {stats.recent.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-hud-muted">Mejor serie de las últimas sesiones</p>
              <ul className="divide-y divide-hud-border rounded-lg border border-hud-border text-sm">
                {stats.recent.map((s) => (
                  <li key={s.id} className="flex items-center justify-between px-3 py-2">
                    <span className="text-hud-muted">{formatDayMonthYear(localDateOf(s.completed_at ?? s.created_at))}</span>
                    <span className="flex items-center gap-2 font-mono tabular-nums">
                      {s.is_pr && <Trophy className="size-3.5 text-attr-str-alt" aria-label="Récord personal" />}
                      {formatWeight(s.weight)} × {s.reps}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <Button className="w-full" onClick={onEdit}>
        <Pencil /> Editar ejercicio
      </Button>
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col-reverse rounded-lg border border-hud-border bg-hud-bg/50 px-2.5 py-2">
      <dt className="text-[11px] text-hud-dim">{label}</dt>
      <dd className="text-base font-semibold">
        {value}
        {unit && <span className="ml-1 text-xs font-normal text-hud-dim">{unit}</span>}
      </dd>
    </div>
  );
}
