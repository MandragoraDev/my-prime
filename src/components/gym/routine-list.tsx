"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, ListPlus, Pencil, Play, Plus, Timer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToday } from "@/hooks/use-clock";
import { useStartWorkout } from "@/hooks/use-gym";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/badges";
import { toast } from "@/components/ui/toast";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatRelativeDay, localDateOf } from "@/lib/dates";
import { nextTemplate } from "@/lib/gym/progression";
import { createExampleRoutines, createTemplate, moveTemplate } from "@/lib/gym/templates";
import { getActiveSession, getLastFinishedSession } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";

/** Gestor de la cola rotativa de rutinas (Día A → B → C → …). */
export function RoutineList() {
  const router = useRouter();
  const today = useToday();
  const start = useStartWorkout();

  const data = useLiveQuery(async () => {
    const templates = (await db.workout_templates.filter(alive).toArray()).sort((a, b) => a.order_index - b.order_index);
    const counts = new Map<string, number>();
    await db.template_exercises.each((te) => {
      if (!te.deleted_at) counts.set(te.template_id, (counts.get(te.template_id) ?? 0) + 1);
    });
    const lastByTemplate = new Map<string, string>();
    await db.workout_sessions.each((s) => {
      if (s.deleted_at || !s.finished_at || !s.template_id) return;
      const prev = lastByTemplate.get(s.template_id);
      if (!prev || s.finished_at > prev) lastByTemplate.set(s.template_id, s.finished_at);
    });
    const last = await getLastFinishedSession(true);
    const allTemplates = await db.workout_templates.toArray();
    return {
      templates,
      counts,
      lastByTemplate,
      next: nextTemplate(allTemplates, last?.template_id ?? null),
      active: await getActiveSession(),
    };
  });

  const create = async () => {
    const template = await createTemplate();
    router.push(`/gym/rutina?id=${template.id}`);
  };

  if (!data) return <div className="h-40 animate-pulse rounded-xl bg-hud-panel" />;

  return (
    <div className="space-y-3">
      {data.active && (
        <Link
          href="/entreno"
          className="flex items-center gap-3 rounded-xl border border-hud-accent/50 bg-hud-accent/5 p-3.5"
        >
          <Timer className="size-5 text-hud-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Entreno en curso</span>
            <span className="block truncate text-xs text-hud-muted">{data.active.name}</span>
          </span>
          <span className="text-sm font-medium text-hud-accent">Continuar</span>
        </Link>
      )}

      {data.templates.length === 0 ? (
        <EmptyState
          icon={<ListPlus />}
          title="Aún no tienes rutinas"
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="primary" onClick={create}>
                <Plus /> Crear rutina
              </Button>
              <Button
                onClick={async () => {
                  await createExampleRoutines();
                  toast({ tone: "success", title: "Rotación Empuje / Tirón / Pierna creada" });
                }}
              >
                Usar rutinas de ejemplo
              </Button>
            </div>
          }
        >
          Las rutinas forman una cola rotativa: al terminar una, la app te propone la siguiente.
        </EmptyState>
      ) : (
        <>
          <ol className="space-y-2">
            {data.templates.map((template, index) => {
              const isNext = data.next?.id === template.id;
              const last = data.lastByTemplate.get(template.id);
              const count = data.counts.get(template.id) ?? 0;
              return (
                <li
                  key={template.id}
                  className={cn(
                    "rounded-xl border bg-hud-panel p-3.5",
                    isNext ? "border-hud-accent/50" : "border-hud-border",
                    !template.is_active && "opacity-60",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-hud-raised font-mono text-sm font-semibold">
                      {String.fromCharCode(65 + (index % 26))}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">{template.name}</p>
                        {isNext && (
                          <span className="rounded bg-hud-accent/15 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-hud-accent uppercase">
                            Siguiente
                          </span>
                        )}
                        {!template.is_active && (
                          <span className="rounded bg-hud-raised px-1.5 py-0.5 text-[10px] text-hud-dim uppercase">Pausada</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-hud-dim">
                        {count} {count === 1 ? "ejercicio" : "ejercicios"}
                        {template.description ? ` · ${template.description}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-hud-dim">
                        {last && today ? `Última vez: ${formatRelativeDay(localDateOf(last), today).toLowerCase()}` : "Sin sesiones todavía"}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Subir ${template.name}`}
                        disabled={index === 0}
                        onClick={() => void moveTemplate(template.id, -1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="ghost"
                        aria-label={`Bajar ${template.name}`}
                        disabled={index === data.templates.length - 1}
                        onClick={() => void moveTemplate(template.id, 1)}
                      >
                        <ArrowDown />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button
                      variant={isNext ? "primary" : "secondary"}
                      size="sm"
                      className="flex-1"
                      disabled={count === 0}
                      onClick={() => void start(template.id)}
                    >
                      <Play /> Iniciar
                    </Button>
                    <ButtonLink href={`/gym/rutina?id=${template.id}`} size="sm" variant="outline" className="flex-1">
                      <Pencil /> Editar
                    </ButtonLink>
                  </div>
                </li>
              );
            })}
          </ol>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={create}>
              <Plus /> Nueva rutina
            </Button>
            <Button variant="ghost" onClick={() => void start(null)}>
              Entreno libre
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
