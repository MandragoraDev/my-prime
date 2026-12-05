"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CalendarClock, Clock, Sparkles, Trash2, Trophy, Weight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { EmptyState } from "@/components/ui/badges";
import { Button, ButtonLink } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatDayShort, formatMonthYear, formatTime, localDateOf } from "@/lib/dates";
import { formatDuration, formatNumber, formatVolume, formatWeight } from "@/lib/format";
import { deleteSession } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";
import type { Exercise, UUID, WorkoutSession, WorkoutSet } from "@/types/db";

interface SessionRow {
  session: WorkoutSession;
  sets: number;
  prs: number;
}

/** Historial cronológico de sesiones terminadas, agrupado por mes. */
export function SessionHistory() {
  const [openId, setOpenId] = useState<UUID | null>(null);
  const rows = useLiveQuery(async (): Promise<SessionRow[]> => {
    const sessions = (await db.workout_sessions.filter((s) => alive(s) && !!s.finished_at).toArray()).sort((a, b) =>
      (b.finished_at ?? "").localeCompare(a.finished_at ?? ""),
    );
    const stats = new Map<string, { sets: number; prs: number }>();
    await db.workout_sets.each((s) => {
      if (s.deleted_at || !s.completed_at) return;
      const st = stats.get(s.session_id) ?? { sets: 0, prs: 0 };
      st.sets++;
      if (s.is_pr) st.prs++;
      stats.set(s.session_id, st);
    });
    return sessions.map((session) => ({ session, ...(stats.get(session.id) ?? { sets: 0, prs: 0 }) }));
  });

  const months = useMemo(() => {
    const groups: { key: string; label: string; rows: SessionRow[] }[] = [];
    for (const row of rows ?? []) {
      const date = localDateOf(row.session.started_at);
      const key = date.slice(0, 7);
      const group = groups.at(-1);
      if (group?.key === key) group.rows.push(row);
      else groups.push({ key, label: formatMonthYear(date), rows: [row] });
    }
    return groups;
  }, [rows]);

  if (!rows) return <div className="h-40 animate-pulse rounded-xl bg-hud-panel" />;

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock />}
        title="Sin sesiones todavía"
        action={<ButtonLink href="/gym" variant="primary">Ir a rutinas</ButtonLink>}
      >
        Cuando termines tu primer entreno aparecerá aquí con su duración, volumen y récords.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-5">
      {months.map((month) => (
        <section key={month.key}>
          <h2 className="mb-2 font-mono text-[11px] tracking-[0.2em] text-hud-dim uppercase">{month.label}</h2>
          <ul className="space-y-2">
            {month.rows.map(({ session, sets, prs }) => (
              <li key={session.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(session.id)}
                  className="w-full rounded-xl border border-hud-border bg-hud-panel p-3.5 text-left transition-colors hover:border-hud-dim/60"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate font-semibold">{session.name}</p>
                    <p className="shrink-0 text-xs text-hud-dim">
                      {formatDayShort(localDateOf(session.started_at))} · {formatTime(session.started_at)}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-hud-muted">
                    <Meta icon={Clock}>{formatDuration(Date.parse(session.finished_at ?? "") - Date.parse(session.started_at))}</Meta>
                    <Meta icon={Weight}>{formatVolume(session.total_volume)}</Meta>
                    <Meta>{sets} series</Meta>
                    {prs > 0 && (
                      <Meta icon={Trophy} className="text-attr-str-alt">
                        {prs} PR
                      </Meta>
                    )}
                    <Meta icon={Sparkles} className="text-xp">
                      +{session.xp_earned} XP
                    </Meta>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <SessionDetailSheet sessionId={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

function Meta({
  icon: Icon,
  children,
  className,
}: {
  icon?: typeof Clock;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1 tabular-nums", className)}>
      {Icon && <Icon className="size-3.5" aria-hidden />}
      {children}
    </span>
  );
}

function SessionDetailSheet({ sessionId, onClose }: { sessionId: UUID | null; onClose: () => void }) {
  const detail = useLiveQuery(async () => {
    if (!sessionId) return null;
    const session = await db.workout_sessions.get(sessionId);
    if (!alive(session)) return null;
    const sets = (await db.workout_sets.where("session_id").equals(sessionId).filter(alive).toArray()).sort(
      (a, b) => a.set_order - b.set_order,
    );
    const groups: { exercise: Exercise | undefined; sets: WorkoutSet[] }[] = [];
    for (const set of sets) {
      const last = groups.at(-1);
      if (last && last.sets[0].exercise_id === set.exercise_id) last.sets.push(set);
      else groups.push({ exercise: await db.exercises.get(set.exercise_id), sets: [set] });
    }
    return { session, groups };
  }, [sessionId]);

  const remove = async () => {
    if (!detail) return;
    const ok = await confirmAction({
      title: "Eliminar sesión",
      message: "Se borrarán sus series y se revertirá la XP que otorgó (sesión y récords).",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    await deleteSession(detail.session.id);
    toast({ title: "Sesión eliminada" });
    onClose();
  };

  return (
    <Sheet
      open={sessionId !== null && !!detail}
      onClose={onClose}
      title={detail?.session.name ?? "Sesión"}
      description={
        detail
          ? `${formatDayShort(localDateOf(detail.session.started_at))} · ${formatDuration(
              Date.parse(detail.session.finished_at ?? "") - Date.parse(detail.session.started_at),
            )} · ${formatVolume(detail.session.total_volume)}`
          : undefined
      }
    >
      {detail && (
        <div className="space-y-3">
          {detail.groups.map(({ exercise, sets }, i) => {
            let working = 0;
            return (
              <div key={`${sets[0].exercise_id}-${i}`} className="rounded-xl border border-hud-border p-3">
                <div className="mb-2 flex items-center gap-2.5">
                  <ExerciseThumb src={exercise?.image_url ?? null} alt="" className="size-9 shrink-0 rounded-md" />
                  <p className="text-sm font-medium">{exercise?.name ?? "Ejercicio eliminado"}</p>
                </div>
                <ul className="space-y-1 font-mono text-sm tabular-nums">
                  {sets.map((s) => {
                    const label = s.set_type === "warmup" ? "W" : String(++working);
                    return (
                      <li key={s.id} className="flex items-center gap-3">
                        <span className={cn("w-5 text-center text-xs", s.set_type === "warmup" ? "text-xp" : "text-hud-dim")}>
                          {label}
                        </span>
                        <span className="flex-1">
                          {formatWeight(s.weight)} kg × {s.reps}
                          {s.rir !== null && <span className="ml-2 text-xs text-hud-dim">RIR {s.rir === 3 ? "3+" : s.rir}</span>}
                        </span>
                        {s.estimated_1rm && <span className="text-xs text-hud-dim">1RM {formatNumber(s.estimated_1rm, 1)}</span>}
                        {s.is_pr && <Trophy className="size-3.5 text-attr-str-alt" aria-label="Récord personal" />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {detail.session.notes && <p className="text-sm text-hud-muted">{detail.session.notes}</p>}
          <Button variant="danger" className="w-full" onClick={remove}>
            <Trash2 /> Eliminar sesión
          </Button>
        </div>
      )}
    </Sheet>
  );
}
