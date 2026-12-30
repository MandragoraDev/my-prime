"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Dumbbell, Play, RefreshCw, Timer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Eyebrow } from "@/components/ui/badges";
import { Button, ButtonLink } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useNow, useToday } from "@/hooks/use-clock";
import { useStartWorkout } from "@/hooks/use-gym";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { localDateOf } from "@/lib/dates";
import { formatClock } from "@/lib/format";
import { loadGymEnabled } from "@/lib/gym/enabled";
import { nextTemplate } from "@/lib/gym/progression";
import { getActiveSession, getLastFinishedSession } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";
import type { UUID } from "@/types/db";

const OVERRIDE_KEY = "workout_override";

interface Override {
  date: string;
  templateId: UUID | null;
}

/** "Entreno de Hoy": la siguiente rutina de la cola rotativa, con opción discreta de cambiarla. */
export function TodayWorkoutCard() {
  const today = useToday();
  const start = useStartWorkout();
  const [choosing, setChoosing] = useState(false);

  const data = useLiveQuery(async () => {
    if (!today) return undefined;
    const allTemplates = await db.workout_templates.toArray();
    const templates = allTemplates.filter((t) => alive(t) && t.is_active).sort((a, b) => a.order_index - b.order_index);
    const last = await getLastFinishedSession();
    const lastRoutine = await getLastFinishedSession(true);
    const overrideRaw = (await db.meta.get(OVERRIDE_KEY))?.value;
    let override: Override | null = null;
    if (typeof overrideRaw === "string") {
      try {
        override = JSON.parse(overrideRaw) as Override;
      } catch {
        override = null;
      }
    }
    const chosen =
      override?.date === today
        ? override.templateId === null
          ? null
          : (templates.find((t) => t.id === override.templateId) ?? nextTemplate(allTemplates, lastRoutine?.template_id ?? null))
        : nextTemplate(allTemplates, lastRoutine?.template_id ?? null);

    const items = chosen
      ? (await db.template_exercises.where("template_id").equals(chosen.id).filter(alive).toArray()).sort(
          (a, b) => a.order_index - b.order_index,
        )
      : [];
    const names = (await db.exercises.bulkGet(items.map((i) => i.exercise_id))).map((e) => e?.name ?? "—");

    return {
      gym: await loadGymEnabled(),
      templates,
      chosen,
      freeChosen: override?.date === today && override.templateId === null,
      names,
      sets: items.reduce((sum, i) => sum + i.target_sets, 0),
      active: await getActiveSession(),
      doneToday: last?.finished_at && localDateOf(last.finished_at) === today ? last : null,
    };
  }, [today]);

  const choose = async (templateId: UUID | null) => {
    if (!today) return;
    await db.meta.put({ key: OVERRIDE_KEY, value: JSON.stringify({ date: today, templateId } satisfies Override) });
    setChoosing(false);
  };

  if (!data) return <div className="h-40 animate-pulse rounded-xl border border-hud-border bg-hud-panel" />;

  if (data.active) return <ActiveCard name={data.active.name} startedAt={data.active.started_at} />;
  // Un entreno a medias se sigue viendo para poder terminarlo.
  if (!data.gym) return null;

  return (
    <section className="relative overflow-hidden rounded-xl border border-hud-border bg-hud-panel p-4">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-16 size-44 rounded-full bg-[radial-gradient(circle,rgba(193,95,77,0.09),transparent_70%)]"
      />
      <div className="relative">
        <div className="flex items-center justify-between">
          <Eyebrow>Entreno de hoy</Eyebrow>
          {data.templates.length > 0 && (
            <button
              type="button"
              onClick={() => setChoosing(true)}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-hud-dim hover:text-hud-muted"
            >
              <RefreshCw className="size-3" aria-hidden /> Cambiar
            </button>
          )}
        </div>

        {data.doneToday && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-buff">
            <CheckCircle2 className="size-3.5" aria-hidden /> Hoy ya entrenaste: {data.doneToday.name}
          </p>
        )}

        {data.templates.length === 0 ? (
          <div className="mt-2">
            <p className="text-lg font-semibold">Sin rutinas todavía</p>
            <p className="mt-1 text-sm text-hud-muted">Crea tu cola rotativa (Día A, B, C…) o entrena libre.</p>
            <div className="mt-4 flex gap-2">
              <ButtonLink href="/gym" variant="primary" className="flex-1">
                Crear rutinas
              </ButtonLink>
              <Button onClick={() => void start(null)}>Entreno libre</Button>
            </div>
          </div>
        ) : data.doneToday ? (
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="min-w-0 text-sm text-hud-muted">
              La próxima vez toca{" "}
              <span className="font-medium text-hud-text">
                {data.chosen && !data.freeChosen ? data.chosen.name : "entreno libre"}
              </span>
              .
            </p>
            <Button
              size="sm"
              disabled={!!data.chosen && !data.freeChosen && data.names.length === 0}
              onClick={() => void start(data.freeChosen ? null : (data.chosen?.id ?? null))}
            >
              <Play /> Entrenar otra vez
            </Button>
          </div>
        ) : data.chosen && !data.freeChosen ? (
          <div className="mt-2">
            <p className="text-xl font-semibold tracking-tight">{data.chosen.name}</p>
            <p className="mt-0.5 text-sm text-hud-muted">
              {data.names.length} ejercicios · {data.sets} series
              {data.chosen.description ? ` · ${data.chosen.description}` : ""}
            </p>
            {data.names.length > 0 && (
              <p className="mt-2 line-clamp-2 text-xs text-hud-dim">{data.names.join(" · ")}</p>
            )}
            <Button
              variant="primary"
              size="lg"
              className="mt-4 w-full"
              disabled={data.names.length === 0}
              onClick={() => void start(data.chosen?.id ?? null)}
            >
              <Play /> Iniciar entreno
            </Button>
            {data.names.length === 0 && (
              <Link href={`/gym/rutina?id=${data.chosen.id}`} className="mt-2 block text-center text-xs text-hud-accent">
                Añade ejercicios a esta rutina
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-2">
            <p className="text-xl font-semibold tracking-tight">Entreno libre</p>
            <p className="mt-0.5 text-sm text-hud-muted">Sin rutina: añade los ejercicios sobre la marcha.</p>
            <Button variant="primary" size="lg" className="mt-4 w-full" onClick={() => void start(null)}>
              <Play /> Iniciar entreno
            </Button>
          </div>
        )}
      </div>

      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Cambiar el entreno de hoy" description="Solo afecta a hoy; la cola rotativa sigue igual.">
        <ul className="space-y-1.5">
          {data.templates.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => void choose(t.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border p-3 text-left",
                  data.chosen?.id === t.id && !data.freeChosen ? "border-hud-accent/60 bg-hud-accent/5" : "border-hud-border hover:bg-hud-raised",
                )}
              >
                <Dumbbell className="size-4 text-hud-dim" aria-hidden />
                <span className="flex-1 font-medium">{t.name}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => void choose(null)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg border p-3 text-left",
                data.freeChosen ? "border-hud-accent/60 bg-hud-accent/5" : "border-hud-border hover:bg-hud-raised",
              )}
            >
              <Play className="size-4 text-hud-dim" aria-hidden />
              <span className="flex-1 font-medium">Entreno libre</span>
            </button>
          </li>
        </ul>
      </Sheet>
    </section>
  );
}

function ActiveCard({ name, startedAt }: { name: string; startedAt: string }) {
  const now = useNow(1000);
  return (
    <Link
      href="/entreno"
      className="flex items-center gap-4 rounded-xl border border-hud-accent/50 bg-hud-accent/5 p-4"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-hud-accent/15">
        <Timer className="size-5 text-hud-accent" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <Eyebrow>Entreno en curso</Eyebrow>
        <span className="block truncate text-lg font-semibold">{name}</span>
      </span>
      <span className="text-right">
        <span className="block font-mono text-lg text-hud-accent tabular-nums">
          {now !== null ? formatClock(now - Date.parse(startedAt)) : "—"}
        </span>
        <span className="text-xs text-hud-muted">Continuar →</span>
      </span>
    </Link>
  );
}
