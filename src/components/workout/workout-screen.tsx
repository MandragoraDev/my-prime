"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, Dumbbell, Plus, Sun, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ExerciseDetailSheet } from "@/components/gym/exercise-detail";
import { ExercisePicker } from "@/components/gym/exercise-picker";
import { EmptyState } from "@/components/ui/badges";
import { Button, ButtonLink } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { ExerciseBlock } from "@/components/workout/exercise-block";
import { RestTimerBar } from "@/components/workout/rest-timer";
import { WorkoutRecapView } from "@/components/workout/workout-recap";
import { useNow } from "@/hooks/use-clock";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { haptic } from "@/lib/feedback";
import { formatClock, formatVolume } from "@/lib/format";
import { loadActiveWorkout, type ActiveWorkout } from "@/lib/gym/active";
import {
  EmptyWorkoutError,
  addExercisesToSession,
  cancelWorkout,
  finishWorkout,
  type WorkoutRecap,
} from "@/lib/gym/workout";
import type { UUID } from "@/types/db";

/** Pantalla de entreno activo (fuera de las pestañas: sin barra inferior). */
export function WorkoutScreen() {
  const router = useRouter();
  const workout = useLiveQuery(loadActiveWorkout);
  const [recap, setRecap] = useState<WorkoutRecap | null>(null);

  if (recap) return <WorkoutRecapView recap={recap} onClose={() => router.replace("/")} />;
  if (workout === undefined) return <div className="mt-6 h-64 animate-pulse rounded-xl bg-hud-panel" />;
  if (workout === null) {
    return (
      <div className="pt-10">
        <EmptyState
          icon={<Dumbbell />}
          title="No hay ningún entreno en curso"
          action={
            <ButtonLink href="/gym" variant="primary">
              Elegir rutina
            </ButtonLink>
          }
        >
          Empieza uno desde Hoy o desde tus rutinas.
        </EmptyState>
      </div>
    );
  }
  return <ActiveWorkoutView workout={workout} onFinished={setRecap} />;
}

function ActiveWorkoutView({ workout, onFinished }: { workout: ActiveWorkout; onFinished: (recap: WorkoutRecap) => void }) {
  const router = useRouter();
  const now = useNow(1000);
  const wake = useWakeLock(true);
  const [picking, setPicking] = useState(false);
  const [detailId, setDetailId] = useState<UUID | null>(null);
  const [finishing, setFinishing] = useState(false);
  const { session, exercises } = workout;

  const elapsed = now !== null ? now - Date.parse(session.started_at) : 0;
  const pending = workout.totalSets - workout.completedSets;

  const finish = async () => {
    const ok = await confirmAction({
      title: "Terminar entreno",
      message:
        pending > 0
          ? `Quedan ${pending} ${pending === 1 ? "serie" : "series"} sin completar: se descartarán.`
          : "Se guardará la sesión y verás el resumen.",
      confirmLabel: "Terminar",
    });
    if (!ok) return;
    setFinishing(true);
    try {
      const recap = await finishWorkout(session.id);
      haptic("success");
      window.scrollTo({ top: 0 });
      onFinished(recap);
    } catch (error) {
      if (error instanceof EmptyWorkoutError) {
        const discard = await confirmAction({
          title: "Sin series completadas",
          message: "No marcaste ninguna serie. ¿Quieres descartar este entreno?",
          confirmLabel: "Descartar",
          tone: "danger",
        });
        if (discard) {
          await cancelWorkout(session.id);
          router.replace("/gym");
        }
      } else {
        console.error(error);
        toast({ tone: "error", title: "No se pudo terminar el entreno" });
      }
    } finally {
      setFinishing(false);
    }
  };

  const cancel = async () => {
    const ok = await confirmAction({
      title: "Cancelar entreno",
      message: "Se descartarán todas las series de esta sesión y no ganarás XP.",
      confirmLabel: "Descartar entreno",
      cancelLabel: "Seguir entrenando",
      tone: "danger",
    });
    if (!ok) return;
    await cancelWorkout(session.id);
    toast({ title: "Entreno descartado" });
    router.replace("/");
  };

  return (
    <div className="pb-40">
      <header className="sticky top-0 z-30 -mx-4 border-b border-hud-border bg-hud-bg/90 px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-3 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Link href="/" className="-ml-2 grid size-9 place-items-center rounded-lg text-hud-muted hover:bg-hud-raised" aria-label="Volver (el entreno sigue en curso)">
            <ChevronLeft className="size-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{session.name}</p>
            <p className="flex items-center gap-2 font-mono text-xs text-hud-muted tabular-nums">
              <span className="text-hud-accent">{formatClock(elapsed)}</span>
              <span>
                {workout.completedSets}/{workout.totalSets} series
              </span>
              <span>{formatVolume(workout.volume)}</span>
              {wake.active && <Sun className="size-3.5 text-xp" aria-label="Pantalla siempre encendida" />}
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={() => void finish()} disabled={finishing}>
            Terminar
          </Button>
        </div>
      </header>

      <div className="mt-4 space-y-3">
        {exercises.map((item) => (
          <ExerciseBlock
            key={item.exercise.id}
            item={item}
            session={session}
            onOpenDetail={() => setDetailId(item.exercise.id)}
          />
        ))}
        {exercises.length === 0 && (
          <p className="rounded-xl border border-dashed border-hud-border p-6 text-center text-sm text-hud-muted">
            Entreno libre: añade los ejercicios que vayas a hacer.
          </p>
        )}
      </div>

      <div className="mt-4 space-y-2">
        <Button className="w-full" size="lg" onClick={() => setPicking(true)}>
          <Plus /> Añadir ejercicio
        </Button>
        <Button variant="ghost" className="w-full text-debuff hover:text-debuff" onClick={() => void cancel()}>
          <X /> Cancelar entreno
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        excludeIds={exercises.map((e) => e.exercise.id)}
        onConfirm={(ids) => addExercisesToSession(session, ids)}
      />
      <ExerciseDetailSheet exerciseId={detailId} onClose={() => setDetailId(null)} />
      <RestTimerBar />
    </div>
  );
}
