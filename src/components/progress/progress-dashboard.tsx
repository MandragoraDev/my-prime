"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { LineChart as LineIcon, Table2, Trophy } from "lucide-react";
import { useMemo, useState } from "react";
import { StrengthChart, VolumeChart } from "@/components/progress/charts";
import { EmptyState, Eyebrow } from "@/components/ui/badges";
import { Segmented, Select } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useToday } from "@/hooks/use-clock";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import {
  addDays,
  dateRange,
  formatDayMonth,
  formatDayMonthYear,
  formatMonthShort,
  localDateOf,
  monthKey,
  startOfWeek,
} from "@/lib/dates";
import { CHART_SERIES } from "@/lib/constants";
import { formatNumber, formatVolume, formatWeight } from "@/lib/format";
import { completionRatio, dayCompletion, indexLogs } from "@/lib/habits/schedule";
import { epley1RM, setVolume } from "@/lib/gym/progression";
import { cn } from "@/lib/utils";
import type { Exercise, ISODate, WorkoutSet } from "@/types/db";

type Granularity = "week" | "month";

/** Pestaña Progreso: fuerza, volumen, constancia y récords personales. */
export function ProgressDashboard() {
  const today = useToday();
  const data = useLiveQuery(async () => {
    if (!today) return undefined;
    const sessions = (await db.workout_sessions.filter((s) => alive(s) && !!s.finished_at).toArray()).sort((a, b) =>
      a.started_at.localeCompare(b.started_at),
    );
    const sessionDate = new Map(sessions.map((s) => [s.id, localDateOf(s.started_at)]));
    const sets = await db.workout_sets
      .filter((s) => alive(s) && !!s.completed_at && s.set_type === "working" && sessionDate.has(s.session_id))
      .toArray();
    const exercises = new Map((await db.exercises.toArray()).map((e) => [e.id, e]));
    const habits = await db.habits.filter(alive).toArray();
    const logs = await db.habit_logs.where("log_date").aboveOrEqual(addDays(today, -200)).filter(alive).toArray();
    return { sessions, sessionDate, sets, exercises, habits, logs, today };
  }, [today]);

  if (!data) return <div className="h-64 animate-pulse rounded-xl bg-hud-panel" />;
  if (data.sessions.length === 0 && data.habits.length === 0) {
    return (
      <EmptyState icon={<LineIcon />} title="Aún no hay datos">
        Completa entrenos y hábitos: aquí verás tu 1RM, tu volumen, tu constancia y tus récords.
      </EmptyState>
    );
  }
  return <Dashboard {...data} />;
}

interface DashboardData {
  sessions: { id: string; started_at: string; total_volume: number }[];
  sessionDate: Map<string, ISODate>;
  sets: WorkoutSet[];
  exercises: Map<string, Exercise>;
  habits: Parameters<typeof dayCompletion>[0];
  logs: Parameters<typeof indexLogs>[0];
  today: ISODate;
}

const e1rmOf = (s: WorkoutSet) => s.estimated_1rm ?? epley1RM(s.weight, s.reps);

function Dashboard({ sessions, sessionDate, sets, exercises, habits, logs, today }: DashboardData) {
  // ---- Resumen 30 días
  const summary = useMemo(() => {
    const from = addDays(today, -29);
    const recent = sessions.filter((s) => localDateOf(s.started_at) >= from);
    const index = indexLogs(logs);
    const perfect = dateRange(from, today).filter((d) => {
      const c = dayCompletion(habits, index, d);
      return c.scheduled > 0 && c.completed === c.scheduled;
    }).length;
    return {
      sessions: recent.length,
      volume: recent.reduce((sum, s) => sum + s.total_volume, 0),
      prs: sets.filter((s) => s.is_pr && (sessionDate.get(s.session_id) ?? "") >= from).length,
      perfect,
    };
  }, [sessions, sets, sessionDate, habits, logs, today]);

  // ---- Fuerza por ejercicio
  const exerciseOptions = useMemo(() => {
    const counts = new Map<string, Set<string>>();
    for (const s of sets) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? new Set()).add(s.session_id));
    return [...counts.entries()]
      .map(([id, sessionsSet]) => ({ id, name: exercises.get(id)?.name ?? "Ejercicio eliminado", sessions: sessionsSet.size }))
      .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, "es"));
  }, [sets, exercises]);

  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const selectedId = exerciseId ?? exerciseOptions[0]?.id ?? null;
  const selectedExercise = selectedId ? exercises.get(selectedId) : undefined;
  const unit = selectedExercise?.weight_mode === "per_hand" ? "kg/mano" : "kg";

  const strength = useMemo(() => {
    if (!selectedId) return [];
    const bySession = new Map<string, WorkoutSet[]>();
    for (const s of sets) {
      if (s.exercise_id !== selectedId) continue;
      bySession.set(s.session_id, [...(bySession.get(s.session_id) ?? []), s]);
    }
    return [...bySession.entries()]
      .map(([sessionId, group]) => ({
        date: sessionDate.get(sessionId) ?? "",
        e1rm: Math.max(...group.map(e1rmOf)),
        max: Math.max(...group.map((s) => s.weight)),
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((p) => ({ ...p, label: formatDayMonth(p.date), e1rm: Math.round(p.e1rm * 10) / 10 }));
  }, [sets, sessionDate, selectedId]);

  // ---- Volumen
  const [granularity, setGranularity] = useState<Granularity>("week");
  const volume = useMemo(() => {
    const buckets = new Map<string, number>();
    const keys: { key: string; label: string }[] = [];
    if (granularity === "week") {
      for (let i = 11; i >= 0; i--) {
        const key = startOfWeek(addDays(today, -7 * i));
        keys.push({ key, label: formatDayMonth(key) });
      }
    } else {
      const [y, m] = today.split("-").map(Number);
      for (let i = 11; i >= 0; i--) {
        const d = new Date(y, m - 1 - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        keys.push({ key, label: formatMonthShort(`${key}-01`) });
      }
    }
    for (const s of sets) {
      const date = sessionDate.get(s.session_id);
      if (!date) continue;
      const key = granularity === "week" ? startOfWeek(date) : monthKey(date);
      buckets.set(key, (buckets.get(key) ?? 0) + setVolume(s, exercises.get(s.exercise_id)));
    }
    return keys.map(({ key, label }) => ({ label, volume: Math.round(buckets.get(key) ?? 0) }));
  }, [sets, sessionDate, exercises, granularity, today]);

  // ---- Constancia de hábitos por mes
  const consistency = useMemo(() => {
    const index = indexLogs(logs);
    const months: { key: string; label: string; ratio: number | null }[] = [];
    const [y, m] = today.split("-").map(Number);
    for (let i = 5; i >= 0; i--) {
      const first = new Date(y, m - 1 - i, 1);
      const key = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, "0")}`;
      const start = `${key}-01`;
      const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
      const endFull = `${key}-${String(last.getDate()).padStart(2, "0")}`;
      const end = endFull > today ? today : endFull;
      let done = 0;
      let scheduled = 0;
      for (const d of dateRange(start, end)) {
        const c = dayCompletion(habits, index, d);
        done += c.completed;
        scheduled += c.scheduled;
      }
      months.push({ key, label: formatMonthShort(start), ratio: scheduled ? done / scheduled : null });
    }
    const monthStart = `${today.slice(0, 7)}-01`;
    const perHabit = habits
      .filter((h) => h.is_active)
      .map((h) => {
        let done = 0;
        let scheduled = 0;
        for (const d of dateRange(monthStart, today)) {
          const c = dayCompletion([h], index, d);
          done += c.completed;
          scheduled += c.scheduled;
        }
        return { name: h.name, ratio: completionRatio({ scheduled, completed: done, frozen: 0 }), done, scheduled };
      });
    return { months, perHabit };
  }, [habits, logs, today]);

  // ---- Récords
  const records = useMemo(() => {
    const best = new Map<string, WorkoutSet>();
    for (const s of sets) {
      const current = best.get(s.exercise_id);
      if (!current || e1rmOf(s) > e1rmOf(current)) best.set(s.exercise_id, s);
    }
    return [...best.values()]
      .map((s) => ({ set: s, exercise: exercises.get(s.exercise_id), date: sessionDate.get(s.session_id) ?? "" }))
      .sort((a, b) => e1rmOf(b.set) - e1rmOf(a.set));
  }, [sets, exercises, sessionDate]);

  const [strengthTable, setStrengthTable] = useState(false);
  const [volumeTable, setVolumeTable] = useState(false);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["Entrenos · 30 d", formatNumber(summary.sessions)],
          ["Volumen · 30 d", formatVolume(summary.volume)],
          ["Récords · 30 d", formatNumber(summary.prs)],
          ["Días al 100% · 30 d", formatNumber(summary.perfect)],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse rounded-xl border border-hud-border bg-hud-panel p-3">
            <dt className="text-[11px] text-hud-dim">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <Panel>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <Eyebrow>Fuerza</Eyebrow>
            <h2 className="font-semibold">1RM estimado y peso máximo</h2>
          </div>
          <TableToggle on={strengthTable} onChange={setStrengthTable} />
        </div>
        {exerciseOptions.length === 0 ? (
          <p className="py-6 text-center text-sm text-hud-muted">Completa series efectivas para ver tu evolución.</p>
        ) : (
          <>
            <Select
              aria-label="Ejercicio"
              value={selectedId ?? ""}
              onChange={(e) => setExerciseId(e.target.value)}
              className="mb-3"
            >
              {exerciseOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.sessions})
                </option>
              ))}
            </Select>
            {strengthTable ? (
              <DataTable
                head={["Fecha", `1RM (${unit})`, `Máx. (${unit})`]}
                rows={[...strength].reverse().map((p) => [formatDayMonthYear(p.date), formatNumber(p.e1rm, 1), formatWeight(p.max)])}
              />
            ) : strength.length < 2 ? (
              <p className="py-6 text-center text-sm text-hud-muted">
                {strength.length === 1
                  ? `Una sesión registrada: 1RM ${formatNumber(strength[0].e1rm, 1)} ${unit}. Con dos o más verás la curva.`
                  : "Sin datos para este ejercicio."}
              </p>
            ) : (
              <StrengthChart data={strength} unit={unit} />
            )}
          </>
        )}
      </Panel>

      <Panel>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <Eyebrow>Volumen</Eyebrow>
            <h2 className="font-semibold">Kilos levantados</h2>
          </div>
          <div className="flex items-center gap-2">
            <Segmented
              label="Agrupar por"
              value={granularity}
              onChange={setGranularity}
              options={[
                { value: "week", label: "Semana" },
                { value: "month", label: "Mes" },
              ]}
            />
            <TableToggle on={volumeTable} onChange={setVolumeTable} />
          </div>
        </div>
        {volumeTable ? (
          <DataTable
            head={[granularity === "week" ? "Semana del" : "Mes", "Volumen"]}
            rows={[...volume].reverse().map((v) => [v.label, formatVolume(v.volume)])}
          />
        ) : (
          <VolumeChart data={volume} />
        )}
      </Panel>

      <Panel>
        <Eyebrow>Constancia</Eyebrow>
        <h2 className="mb-3 font-semibold">Cumplimiento de hábitos</h2>
        {habits.length === 0 ? (
          <p className="text-sm text-hud-muted">Crea hábitos para medir tu constancia.</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            <MeterList
              title="Por mes"
              items={consistency.months.map((m) => ({ key: m.key, label: m.label, ratio: m.ratio }))}
            />
            <MeterList
              title="Este mes, por hábito"
              items={consistency.perHabit.map((h) => ({
                key: h.name,
                label: h.name,
                ratio: h.ratio,
                detail: `${h.done}/${h.scheduled}`,
              }))}
            />
          </div>
        )}
      </Panel>

      <Panel>
        <Eyebrow>Salón de la fama</Eyebrow>
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Trophy className="size-4 text-attr-str-alt" aria-hidden /> Récords personales
        </h2>
        {records.length === 0 ? (
          <p className="text-sm text-hud-muted">Aún no hay series efectivas registradas.</p>
        ) : (
          <DataTable
            head={["Ejercicio", "Serie", "1RM", "Fecha"]}
            rows={records.map((r) => [
              r.exercise?.name ?? "Ejercicio eliminado",
              `${formatWeight(r.set.weight)} × ${r.set.reps}`,
              formatNumber(e1rmOf(r.set), 1),
              r.date ? (today && r.date.slice(0, 4) === today.slice(0, 4) ? formatDayMonth(r.date) : formatDayMonthYear(r.date)) : "—",
            ])}
          />
        )}
      </Panel>
    </div>
  );
}

function TableToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg border",
        on ? "border-hud-accent/60 text-hud-accent" : "border-hud-border text-hud-dim hover:text-hud-muted",
      )}
      aria-label={on ? "Ver gráfica" : "Ver tabla"}
      title={on ? "Ver gráfica" : "Ver tabla"}
    >
      {on ? <LineIcon className="size-4" /> : <Table2 className="size-4" />}
    </button>
  );
}

function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="max-h-80 overflow-auto rounded-lg border border-hud-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-hud-raised text-left text-[11px] text-hud-dim uppercase">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={cn("px-2.5 py-2 font-medium whitespace-nowrap", i > 0 && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hud-border">
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td
                  key={i}
                  className={cn(
                    "px-2.5 py-2",
                    i > 0 && "text-right font-mono whitespace-nowrap tabular-nums text-hud-muted",
                    i === 0 && "max-w-32 truncate",
                  )}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Medidores horizontales: el % es la cifra; la barra solo la acompaña. */
function MeterList({
  title,
  items,
}: {
  title: string;
  items: { key: string; label: string; ratio: number | null; detail?: string }[];
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-medium text-hud-muted">{title}</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.key} className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-2 text-xs">
            <span className="truncate first-letter:uppercase">{item.label}</span>
            <span
              className="h-2 overflow-hidden rounded-full"
              style={{ backgroundColor: `color-mix(in oklab, ${CHART_SERIES.primary} 16%, transparent)` }}
            >
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.round((item.ratio ?? 0) * 100)}%`, backgroundColor: CHART_SERIES.primary }}
              />
            </span>
            <span className="text-right font-mono tabular-nums text-hud-muted" title={item.detail}>
              {item.ratio === null ? "—" : `${Math.round(item.ratio * 100)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
