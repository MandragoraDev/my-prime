"use client";

import { ArrowUpRight, CircleHelp, Hourglass, Minus, MoreHorizontal, Pin, Plus, Target } from "lucide-react";
import { useState } from "react";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Select, Textarea } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { PlateHint } from "@/components/workout/plate-calculator";
import { SetRow } from "@/components/workout/set-row";
import { MUSCLE_GROUP_META, REST_OPTIONS, WEIGHT_MODE_LABEL } from "@/lib/constants";
import { formatNumber, formatWeight } from "@/lib/format";
import type { ActiveExercise } from "@/lib/gym/active";
import { updateExercise } from "@/lib/gym/exercises";
import { updateTemplateExercise } from "@/lib/gym/templates";
import { addSet, removeExerciseFromSession, removeLastSet } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";
import type { WorkoutSession, WorkoutSet } from "@/types/db";

/** Peso de la última serie efectiva ya hecha antes de esta: se sugiere en las siguientes. */
function weightDoneBefore(sets: WorkoutSet[], set: WorkoutSet, allowZero: boolean): number | null {
  const done = sets
    .slice(0, sets.indexOf(set))
    .filter((s) => s.completed_at && s.set_type === "working" && (allowZero || s.weight > 0));
  return done.at(-1)?.weight ?? null;
}

/** Bloque de un ejercicio en el entreno activo: notas fijadas, meta de hoy y series. */
export function ExerciseBlock({
  item,
  session,
  onOpenDetail,
}: {
  item: ActiveExercise;
  session: WorkoutSession;
  onOpenDetail: () => void;
}) {
  const { exercise, sets, suggestion, targets, previous, templateExercise, stall } = item;
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [notes, setNotes] = useState(exercise.pinned_notes ?? "");

  const prevWorking = previous?.working ?? [];
  const prevWarmup = previous?.warmup ?? [];
  let workingIndex = 0;
  let warmupIndex = 0;
  const bodyweight = exercise.equipment_type === "bodyweight";

  const increase = suggestion.kind === "increase" || suggestion.kind === "bodyweight_up";
  const done = sets.filter((s) => s.completed_at).length;

  return (
    <article className="rounded-xl border border-hud-border bg-hud-panel p-3">
      <header className="flex items-start gap-3">
        <button type="button" onClick={onOpenDetail} className="shrink-0" aria-label={`Ver ficha de ${exercise.name}`}>
          <ExerciseThumb src={exercise.image_url} alt="" className="size-14 rounded-lg" />
        </button>
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpenDetail} className="block text-left">
            <h3 className="leading-snug font-semibold">{exercise.name}</h3>
          </button>
          <p className="text-xs text-hud-dim">
            {MUSCLE_GROUP_META[exercise.muscle_group].label} · {targets.repsMin}–{targets.repsMax} reps · {done}/{sets.length}
          </p>
        </div>
        <Button size="icon-sm" variant="ghost" onClick={() => setMenuOpen(true)} aria-label="Opciones del ejercicio">
          <MoreHorizontal />
        </Button>
      </header>

      {editingNotes ? (
        <Textarea
          autoFocus
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            setEditingNotes(false);
            const next = notes.trim() || null;
            if (next !== exercise.pinned_notes) void updateExercise(exercise.id, { pinned_notes: next });
          }}
          className="mt-2.5 min-h-14 text-xs"
          placeholder="Banco inclinación 3, agarre neutro…"
          aria-label="Notas fijadas"
        />
      ) : (
        <button
          type="button"
          onClick={() => setEditingNotes(true)}
          className={cn(
            "mt-2.5 flex w-full items-start gap-1.5 rounded-md px-2 py-1.5 text-left text-xs",
            exercise.pinned_notes ? "bg-xp/10 text-hud-text" : "text-hud-dim hover:bg-hud-raised",
          )}
        >
          <Pin className={cn("mt-0.5 size-3 shrink-0", exercise.pinned_notes && "text-xp")} aria-hidden />
          {exercise.pinned_notes ?? "Añadir nota fijada"}
        </button>
      )}

      <div
        className={cn(
          "mt-2 flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs",
          increase ? "border-buff/50 bg-buff/10" : "border-hud-border bg-hud-bg/60",
        )}
      >
        {increase ? (
          <ArrowUpRight className="size-4 shrink-0 text-buff" aria-hidden />
        ) : (
          <Target className="size-4 shrink-0 text-hud-accent" aria-hidden />
        )}
        <span>
          <span className="font-semibold">Meta de hoy: </span>
          {suggestion.text}
        </span>
      </div>
      {stall && (
        <div className="mt-1.5 flex gap-2 rounded-md border border-dashed border-hud-border px-2 py-1.5 text-xs text-hud-muted">
          <Hourglass className="mt-0.5 size-3.5 shrink-0 text-hud-accent" aria-hidden />
          <p>
            <span className="font-semibold text-hud-text">Estancado: </span>
            {stall.sessions} sesiones sin superar tu mejor 1RM ({formatNumber(stall.best, 1)} kg). Prueba hoy una descarga con{" "}
            {formatWeight(stall.deloadWeight)} kg (−10 %) y vuelve a subir, o cambia unas semanas a {targets.repsMax}–
            {targets.repsMax + 4} reps.
          </p>
        </div>
      )}
      {exercise.equipment_type === "barbell" && <PlateHint weight={suggestion.weight} />}

      <div className="mt-3">
        <div className="grid grid-cols-[1.75rem_minmax(2.25rem,1fr)_minmax(0,4.25rem)_minmax(0,3.5rem)_2.5rem_2.5rem] gap-1.5 px-1 pb-1 text-center font-mono text-[10px] text-hud-dim uppercase">
          <span>Serie</span>
          <span>Antes</span>
          <span title={WEIGHT_MODE_LABEL[exercise.weight_mode]}>{exercise.weight_mode === "per_hand" ? "kg/mano" : "kg"}</span>
          <span>Reps</span>
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="relative inline-flex items-center justify-center gap-0.5 uppercase before:absolute before:-inset-x-1 before:-inset-y-2.5"
            aria-label="Qué es el RIR y cómo anotar una serie"
          >
            RIR <CircleHelp className="size-3" aria-hidden />
          </button>
          <span aria-hidden>✓</span>
        </div>
        <div className="space-y-1">
          {sets.map((set) => {
            const warmup = set.set_type === "warmup";
            const index = warmup ? warmupIndex++ : workingIndex++;
            const ghost = warmup ? prevWarmup[index] : prevWorking[index];
            const placeholderWeight = warmup ? (ghost?.weight ?? null) : (weightDoneBefore(sets, set, bodyweight) ?? suggestion.weight ?? ghost?.weight ?? null);
            const placeholderReps = warmup
              ? (ghost?.reps ?? null)
              : suggestion.kind === "increase"
                ? targets.repsMin
                : (ghost?.reps ?? targets.repsMin);
            return (
              <SetRow
                key={set.id}
                set={set}
                label={warmup ? "W" : String(index + 1)}
                ghost={ghost}
                placeholderWeight={placeholderWeight}
                placeholderReps={placeholderReps}
                requireWeight={!bodyweight}
                restSeconds={targets.restSeconds}
                exerciseName={exercise.name}
              />
            );
          })}
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="ghost" className="flex-1" onClick={() => void addSet(session.id, exercise.id)}>
            <Plus /> Serie
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="flex-1"
            disabled={sets.length <= 1}
            onClick={() => void removeLastSet(session.id, exercise.id)}
          >
            <Minus /> Serie
          </Button>
        </div>
      </div>

      <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Cómo anotar una serie">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="font-semibold">RIR: repeticiones en reserva</dt>
            <dd className="mt-0.5 text-hud-muted">
              Cuántas más podrías haber hecho al terminar la serie. 0 es que no salía ni una más; 2 es que te quedaban dos.
              Es opcional: toca la casilla para cambiarlo.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Calentamiento (W)</dt>
            <dd className="mt-0.5 text-hud-muted">
              Toca el número de la serie para marcarla como calentamiento. No cuenta para tus kilos ni tus récords.
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Números en gris</dt>
            <dd className="mt-0.5 text-hud-muted">
              Son la sugerencia de hoy. Si haces justo eso, toca ✓ sin escribir nada.
            </dd>
          </div>
          {exercise.weight_mode === "per_hand" && (
            <div>
              <dt className="font-semibold">kg/mano</dt>
              <dd className="mt-0.5 text-hud-muted">El peso de una sola mancuerna, no el de las dos juntas.</dd>
            </div>
          )}
        </dl>
      </Sheet>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={exercise.name}>
        <div className="space-y-4">
          {item.historicalBest !== null && (
            <p className="text-sm text-hud-muted">
              Mejor 1RM estimado: <span className="font-mono text-hud-text">{formatNumber(item.historicalBest, 1)} kg</span>
            </p>
          )}
          {templateExercise ? (
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-hud-muted">Descanso tras cada serie</span>
              <Select
                value={templateExercise.rest_seconds}
                onChange={(e) => void updateTemplateExercise(templateExercise.id, { rest_seconds: Number(e.target.value) })}
              >
                {[...new Set([...REST_OPTIONS, templateExercise.rest_seconds])]
                  .sort((a, b) => a - b)
                  .map((s) => (
                    <option key={s} value={s}>
                      {s >= 60 && s % 60 === 0 ? `${s / 60} min` : `${s} s`}
                    </option>
                  ))}
              </Select>
              <span className="block text-[11px] text-hud-dim">Se guarda en la rutina para las próximas sesiones.</span>
            </label>
          ) : (
            <p className="text-sm text-hud-muted">Descanso: {targets.restSeconds} s (por defecto según el material).</p>
          )}
          <Button
            variant="danger"
            className="w-full"
            onClick={async () => {
              const ok = await confirmAction({
                title: "Quitar ejercicio",
                message: "Se eliminarán sus series de este entreno.",
                confirmLabel: "Quitar",
                tone: "danger",
              });
              if (!ok) return;
              setMenuOpen(false);
              await removeExerciseFromSession(session.id, exercise.id);
            }}
          >
            Quitar del entreno
          </Button>
        </div>
      </Sheet>
    </article>
  );
}
