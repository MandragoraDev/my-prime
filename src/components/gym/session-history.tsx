"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CalendarClock, Clock, Pencil, Sparkles, Trash2, Trophy, Undo2, Weight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { EmptyState } from "@/components/ui/badges";
import { Button, ButtonLink } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Input } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatDayShort, formatMonthYear, formatTime, localDateOf } from "@/lib/dates";
import { formatDuration, formatNumber, formatVolume, formatWeight, parseDecimal } from "@/lib/format";
import { MAX_SET_REPS, MAX_SET_WEIGHT, correctFinishedSession, deleteSession, type SetCorrection } from "@/lib/gym/workout";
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
          <h2 className="mb-2 font-display text-xs font-semibold tracking-wider text-hud-muted">{month.label}</h2>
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
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<UUID, { weight: string; reps: string }>>({});
  const [removed, setRemoved] = useState<Set<UUID>>(new Set());
  const [saving, setSaving] = useState(false);

  const close = () => {
    setEditing(false);
    onClose();
  };

  const startEditing = () => {
    if (!detail) return;
    const next: Record<UUID, { weight: string; reps: string }> = {};
    for (const group of detail.groups) {
      for (const s of group.sets) next[s.id] = { weight: formatWeight(s.weight), reps: String(s.reps) };
    }
    setDraft(next);
    setRemoved(new Set());
    setEditing(true);
  };

  const toggleRemoved = (id: UUID) =>
    setRemoved((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const invalid = Object.entries(draft).some(([id, v]) => {
    if (removed.has(id)) return false;
    const weight = parseDecimal(v.weight);
    const reps = parseDecimal(v.reps);
    return weight === null || weight > MAX_SET_WEIGHT || reps === null || !Number.isInteger(reps) || reps < 1 || reps > MAX_SET_REPS;
  });

  const save = async () => {
    if (!detail || invalid) return;
    const corrections: SetCorrection[] = Object.entries(draft)
      .filter(([id]) => !removed.has(id))
      .map(([id, v]) => ({ id, weight: parseDecimal(v.weight) ?? 0, reps: parseDecimal(v.reps) ?? 0 }));
    setSaving(true);
    try {
      const result = await correctFinishedSession(detail.session.id, corrections, [...removed]);
      setEditing(false);
      if (!result.changed) {
        toast({ title: "Sin cambios" });
        return;
      }
      const notes = [
        result.prsGained ? `${result.prsGained} récord${result.prsGained === 1 ? "" : "s"} nuevo${result.prsGained === 1 ? "" : "s"}` : null,
        result.prsLost ? `${result.prsLost} récord${result.prsLost === 1 ? "" : "s"} retirado${result.prsLost === 1 ? "" : "s"}` : null,
      ].filter(Boolean);
      toast({
        tone: "success",
        title: "Sesión corregida",
        description: notes.length ? `Volumen y XP recalculados · ${notes.join(" · ")}` : "Volumen y récords recalculados.",
      });
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo corregir" });
    } finally {
      setSaving(false);
    }
  };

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
    close();
  };

  return (
    <Sheet
      open={sessionId !== null && !!detail}
      onClose={close}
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
                <ul className={cn("font-mono text-sm tabular-nums", editing ? "space-y-1.5" : "space-y-1")}>
                  {sets.map((s) => {
                    const label = s.set_type === "warmup" ? "W" : String(++working);
                    if (editing) {
                      const value = draft[s.id] ?? { weight: "", reps: "" };
                      const gone = removed.has(s.id);
                      const set = (patch: Partial<typeof value>) => setDraft((d) => ({ ...d, [s.id]: { ...value, ...patch } }));
                      return (
                        <li key={s.id} className="flex items-center gap-2">
                          <span className={cn("w-5 text-center text-xs", s.set_type === "warmup" ? "text-xp" : "text-hud-dim")}>
                            {label}
                          </span>
                          {gone ? (
                            <span className="flex-1 text-hud-dim line-through">
                              {value.weight} kg × {value.reps}
                            </span>
                          ) : (
                            <span className="flex flex-1 items-center gap-1.5">
                              <Input
                                inputMode="decimal"
                                aria-label={`Peso serie ${label}`}
                                value={value.weight}
                                onChange={(e) => set({ weight: e.target.value })}
                                className="h-9 w-20 text-right font-mono"
                              />
                              <span className="text-xs text-hud-dim">kg ×</span>
                              <Input
                                inputMode="numeric"
                                aria-label={`Repeticiones serie ${label}`}
                                value={value.reps}
                                onChange={(e) => set({ reps: e.target.value })}
                                className="h-9 w-14 text-right font-mono"
                              />
                            </span>
                          )}
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => toggleRemoved(s.id)}
                            aria-label={gone ? `Recuperar serie ${label}` : `Quitar serie ${label}`}
                          >
                            {gone ? <Undo2 /> : <Trash2 />}
                          </Button>
                        </li>
                      );
                    }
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
          {editing ? (
            <>
              <p className="text-xs text-hud-dim">
                Al guardar se recalculan el 1RM, el volumen y los récords del ejercicio (también en sesiones posteriores), y su
                XP.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => setEditing(false)} disabled={saving}>
                  Cancelar
                </Button>
                <Button variant="primary" onClick={() => void save()} disabled={saving || invalid}>
                  Guardar cambios
                </Button>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={startEditing}>
                <Pencil /> Corregir series
              </Button>
              <Button variant="danger" onClick={remove}>
                <Trash2 /> Eliminar
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}
