"use client";

import { Check, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/toast";
import { haptic, unlockAudio } from "@/lib/feedback";
import { formatWeight, parseDecimal } from "@/lib/format";
import { startRestTimer, toggleSetComplete, toggleSetType, updateSetValues } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";
import type { RIR, WorkoutSet } from "@/types/db";

const RIR_CYCLE: (RIR | null)[] = [null, 0, 1, 2, 3];

export function critToast(exerciseName: string) {
  haptic("crit");
  toast({
    tone: "crit",
    title: "¡GOLPE CRÍTICO! Nuevo récord (+20 XP Fuerza)",
    description: `${exerciseName}: superas tu mejor 1RM estimado.`,
  });
}

/**
 * Fila de una serie: número (toca para alternar W/efectiva), Ghost Text de la
 * sesión anterior, peso, reps, RIR rápido y check. Los campos vacíos usan la
 * meta sugerida (placeholder) al completar.
 */
export function SetRow({
  set,
  label,
  ghost,
  placeholderWeight,
  placeholderReps,
  requireWeight,
  restSeconds,
  exerciseName,
}: {
  set: WorkoutSet;
  label: string;
  ghost: WorkoutSet | undefined;
  placeholderWeight: number | null;
  placeholderReps: number | null;
  /** Pide el peso si no hay ninguno escrito ni sugerido (un 0 escrito a mano sí vale). */
  requireWeight: boolean;
  restSeconds: number;
  exerciseName: string;
}) {
  const done = !!set.completed_at;
  const [weight, setWeight] = useState(done || set.weight > 0 ? formatWeight(set.weight) : "");
  const [reps, setReps] = useState(done || set.reps > 0 ? String(set.reps) : "");
  const [busy, setBusy] = useState(false);
  const weightRef = useRef<HTMLInputElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

  const persist = (field: "weight" | "reps", raw: string) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      saveTimer.current = null;
      const value = field === "weight" ? parseDecimal(raw) : Number.parseInt(raw, 10);
      const next = value != null && Number.isFinite(value) ? Math.max(0, value) : 0;
      if (next === set[field]) return;
      const { newPr } = await updateSetValues(set.id, field === "weight" ? { weight: next } : { reps: Math.round(next) });
      if (newPr) critToast(exerciseName);
    }, 450);
  };

  const flush = () => {
    if (!saveTimer.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const w = parseDecimal(weight);
    const r = Number.parseInt(reps, 10);
    void updateSetValues(set.id, { weight: w ?? 0, reps: Number.isFinite(r) ? r : 0 });
  };

  const toggle = async () => {
    if (busy) return;
    unlockAudio();
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    setBusy(true);
    try {
      if (done) {
        await toggleSetComplete(set.id, { weight: set.weight, reps: set.reps });
        haptic("tap");
        return;
      }
      const typedWeight = parseDecimal(weight) ?? placeholderWeight;
      if (typedWeight === null && requireWeight) {
        toast({ tone: "error", title: "Escribe el peso de la serie" });
        haptic("warn");
        weightRef.current?.focus();
        return;
      }
      const w = typedWeight ?? 0;
      const parsedReps = Number.parseInt(reps, 10);
      const r = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : (placeholderReps ?? 0);
      if (r <= 0) {
        toast({ tone: "error", title: "Indica las repeticiones de la serie" });
        haptic("warn");
        return;
      }
      setWeight(formatWeight(w));
      setReps(String(r));
      const result = await toggleSetComplete(set.id, { weight: w, reps: r });
      haptic("success");
      if (result.newPr) critToast(exerciseName);
      if (restSeconds > 0) await startRestTimer(restSeconds, set.exercise_id);
    } catch (error) {
      console.error(error);
      toast({ tone: "error", title: "No se pudo guardar la serie" });
    } finally {
      setBusy(false);
    }
  };

  const cycleRir = () => {
    const i = RIR_CYCLE.indexOf(set.rir);
    void updateSetValues(set.id, { rir: RIR_CYCLE[(i + 1) % RIR_CYCLE.length] });
    haptic("tap");
  };

  const warmup = set.set_type === "warmup";

  return (
    <div
      className={cn(
        "grid grid-cols-[1.75rem_minmax(2.25rem,1fr)_minmax(0,4.25rem)_minmax(0,3.5rem)_2.5rem_2.5rem] items-center gap-1.5 rounded-lg px-1 py-1 transition-colors",
        done && "bg-buff/10",
        set.is_pr && "bg-attr-str-alt/10 ring-1 ring-attr-str-alt/50",
      )}
    >
      <button
        type="button"
        onClick={() => void toggleSetType(set.id)}
        className={cn(
          "grid h-9 place-items-center rounded-md font-mono text-sm font-semibold",
          warmup ? "bg-xp/15 text-xp" : "bg-hud-raised text-hud-text",
        )}
        aria-label={warmup ? "Serie de calentamiento. Tocar para marcar como efectiva" : `Serie ${label}. Tocar para marcar como calentamiento`}
      >
        {label}
      </button>

      <span className="truncate text-center font-mono text-[11px] text-hud-dim" title="Sesión anterior">
        {ghost ? `${formatWeight(ghost.weight)} × ${ghost.reps}` : "—"}
      </span>

      <input
        ref={weightRef}
        type="text"
        inputMode="decimal"
        enterKeyHint="next"
        aria-label={`Peso serie ${label}`}
        value={weight}
        placeholder={placeholderWeight != null ? formatWeight(placeholderWeight) : "kg"}
        onChange={(e) => {
          setWeight(e.target.value);
          persist("weight", e.target.value);
        }}
        onBlur={flush}
        onFocus={(e) => e.target.select()}
        className="h-9 w-full rounded-md border border-hud-border bg-hud-bg text-center font-mono text-sm tabular-nums placeholder:text-hud-dim/70 focus:border-hud-accent/70 focus:outline-none"
      />

      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        aria-label={`Repeticiones serie ${label}`}
        value={reps}
        placeholder={placeholderReps != null ? String(placeholderReps) : "reps"}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "");
          setReps(v);
          persist("reps", v);
        }}
        onBlur={flush}
        onFocus={(e) => e.target.select()}
        className="h-9 w-full rounded-md border border-hud-border bg-hud-bg text-center font-mono text-sm tabular-nums placeholder:text-hud-dim/70 focus:border-hud-accent/70 focus:outline-none"
      />

      <button
        type="button"
        onClick={cycleRir}
        aria-label={`RIR: ${set.rir === null ? "sin indicar" : set.rir === 3 ? "3 o más" : set.rir}. Tocar para cambiar`}
        className={cn(
          "h-9 rounded-md border font-mono text-xs",
          set.rir === null ? "border-hud-border text-hud-dim" : "border-hud-accent/40 bg-hud-accent/10 text-hud-text",
        )}
      >
        {set.rir === null ? "RIR" : set.rir === 3 ? "3+" : set.rir}
      </button>

      <button
        type="button"
        onClick={() => void toggle()}
        disabled={busy}
        aria-pressed={done}
        aria-label={done ? `Desmarcar serie ${label}` : `Completar serie ${label}`}
        className={cn(
          "grid h-9 place-items-center rounded-md border transition-colors",
          done
            ? set.is_pr
              ? "border-attr-str-alt bg-attr-str-alt text-hud-bg"
              : "border-buff bg-buff text-hud-bg"
            : "border-hud-border text-hud-dim hover:border-buff/60 hover:text-buff",
        )}
      >
        {set.is_pr ? <Trophy className="size-4" /> : <Check className="size-4" strokeWidth={3} />}
      </button>
    </div>
  );
}
