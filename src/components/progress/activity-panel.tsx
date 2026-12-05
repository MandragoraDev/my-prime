"use client";

import { useMemo, useState } from "react";
import { TotalsChart } from "@/components/progress/charts";
import { DataTable, MiniStat, TableToggle } from "@/components/progress/parts";
import { Eyebrow } from "@/components/ui/badges";
import { Select } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { addDays, formatDayMonth, startOfWeek } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { Habit, HabitLog, ISODate } from "@/types/db";

const WEEKS = 12;

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Totales semanales de un hábito con cantidad (flexiones, minutos de cuerda, km…). */
export function ActivityPanel({ habits, logs, today }: { habits: Habit[]; logs: HabitLog[]; today: ISODate }) {
  const options = useMemo(() => {
    const logged = new Set(logs.filter((l) => l.current_value > 0).map((l) => l.habit_id));
    return habits
      .filter((h) => h.type === "quantitative")
      .sort((a, b) => Number(logged.has(b.id)) - Number(logged.has(a.id)) || a.order_index - b.order_index);
  }, [habits, logs]);

  const [habitId, setHabitId] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const habit = options.find((h) => h.id === habitId) ?? options[0];

  const stats = useMemo(() => {
    if (!habit) return null;
    const currentWeek = startOfWeek(today);
    const firstWeek = addDays(currentWeek, -7 * (WEEKS - 1));
    const totals = new Map<string, number>();
    let best: { value: number; date: ISODate } | null = null;
    let firstLogged: ISODate | null = null;
    for (const log of logs) {
      if (log.habit_id !== habit.id || log.current_value <= 0 || log.log_date < firstWeek || log.log_date > today) continue;
      const week = startOfWeek(log.log_date);
      totals.set(week, (totals.get(week) ?? 0) + log.current_value);
      if (!best || log.current_value > best.value) best = { value: log.current_value, date: log.log_date };
      if (!firstLogged || log.log_date < firstLogged) firstLogged = log.log_date;
    }
    const weeks = Array.from({ length: WEEKS }, (_, i) => {
      const key = addDays(firstWeek, 7 * i);
      return { key, label: formatDayMonth(key), value: round1(totals.get(key) ?? 0) };
    });
    // Media desde la primera semana con registros (no penaliza las semanas previas al hábito).
    const activeWeeks = firstLogged ? weeks.filter((w) => w.key >= startOfWeek(firstLogged)) : [];
    const sum = activeWeeks.reduce((acc, w) => acc + w.value, 0);
    return {
      weeks,
      thisWeek: totals.get(currentWeek) ?? 0,
      best,
      average: activeWeeks.length ? sum / activeWeeks.length : 0,
      hasData: totals.size > 0,
    };
  }, [habit, logs, today]);

  const unit = habit?.unit ?? "";
  const withUnit = (v: number) => `${formatNumber(round1(v), 1)}${unit ? ` ${unit}` : ""}`;

  return (
    <Panel>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <Eyebrow>Actividad</Eyebrow>
          <h2 className="font-semibold">Totales por semana</h2>
        </div>
        {stats?.hasData && <TableToggle on={table} onChange={setTable} />}
      </div>

      {!habit || !stats ? (
        <p className="py-4 text-center text-sm text-hud-muted">
          Crea un hábito con cantidad (en Plantillas rápidas: Flexiones, Saltar la cuerda o Correr) y aquí verás sus
          totales semanales.
        </p>
      ) : (
        <>
          <Select aria-label="Hábito" value={habit.id} onChange={(e) => setHabitId(e.target.value)} className="mb-3">
            {options.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
                {h.unit ? ` (${h.unit})` : ""}
              </option>
            ))}
          </Select>
          {!stats.hasData ? (
            <p className="py-4 text-center text-sm text-hud-muted">Sin registros en las últimas {WEEKS} semanas.</p>
          ) : (
            <>
              <dl className="mb-3 grid grid-cols-3 gap-2">
                <MiniStat label="Esta semana" value={withUnit(stats.thisWeek)} />
                <MiniStat label="Media semanal" value={withUnit(stats.average)} />
                <MiniStat
                  label={stats.best ? `Mejor día · ${formatDayMonth(stats.best.date)}` : "Mejor día"}
                  value={stats.best ? withUnit(stats.best.value) : "—"}
                />
              </dl>
              {table ? (
                <DataTable
                  head={["Semana del", `Total${unit ? ` (${unit})` : ""}`]}
                  rows={[...stats.weeks].reverse().map((w) => [w.label, formatNumber(w.value, 1)])}
                />
              ) : (
                <TotalsChart data={stats.weeks} unit={unit} name={habit.name} />
              )}
            </>
          )}
        </>
      )}
    </Panel>
  );
}
