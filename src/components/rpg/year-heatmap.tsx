"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { useGymEnabled } from "@/hooks/use-character";
import { useToday } from "@/hooks/use-clock";
import { HEATMAP_EMPTY, HEATMAP_RAMP, THEME } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { addDays, formatDayLong, formatMonthShort, localDateOf, startOfWeek } from "@/lib/dates";
import { completionRatio, dayCompletion, indexLogs } from "@/lib/habits/schedule";
import { cn } from "@/lib/utils";
import type { ISODate } from "@/types/db";

/**
 * Heatmap anual estilo GitHub. La intensidad combina el % de hábitos cumplidos y
 * si hubo entreno. Rampa secuencial de un solo tono (verde), validada sobre el
 * fondo del panel; el nivel 0 es la celda vacía.
 */

const WEEKS = 53;
const CELL = 11;
const GAP = 2;

interface DayInfo {
  date: ISODate;
  habits: { completed: number; scheduled: number } | null;
  trained: boolean;
  level: number;
}

function intensity(ratio: number | null, trained: boolean): number {
  if (ratio === null) return trained ? 0.75 : 0;
  return trained ? Math.min(1, 0.35 + 0.65 * ratio) : 0.85 * ratio;
}

function levelOf(score: number): number {
  if (score <= 0) return 0;
  if (score < 0.35) return 1;
  if (score < 0.6) return 2;
  if (score < 0.85) return 3;
  return 4;
}

const colorOf = (level: number) => (level === 0 ? HEATMAP_EMPTY : HEATMAP_RAMP[level - 1]);

export function YearHeatmap() {
  const today = useToday();
  const gym = useGymEnabled();
  const days = useLiveQuery(async () => {
    if (!today) return undefined;
    const start = startOfWeek(addDays(today, -7 * (WEEKS - 1)));
    const [habits, logs, sessions] = await Promise.all([
      db.habits.filter((h) => !h.deleted_at).toArray(),
      db.habit_logs.where("log_date").between(start, today, true, true).filter((l) => !l.deleted_at).toArray(),
      db.workout_sessions.filter((s) => !s.deleted_at && !!s.finished_at).toArray(),
    ]);
    const index = indexLogs(logs);
    const trainedDays = new Set(sessions.map((s) => localDateOf(s.finished_at ?? s.started_at)));

    const out: DayInfo[] = [];
    for (let date = start; date <= today; date = addDays(date, 1)) {
      const completion = dayCompletion(habits, index, date);
      const ratio = completionRatio(completion);
      const trained = trainedDays.has(date);
      out.push({
        date,
        habits: completion.scheduled > 0 ? { completed: completion.completed, scheduled: completion.scheduled } : null,
        trained,
        level: levelOf(intensity(ratio, trained)),
      });
    }
    return out;
  }, [today]);

  const [selected, setSelected] = useState<DayInfo | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Lo más reciente queda a la derecha: en móvil arranca desplazado al final.
    if (days && scroller.current) scroller.current.scrollLeft = scroller.current.scrollWidth;
  }, [days]);

  const weeks = useMemo(() => {
    const cols: DayInfo[][] = [];
    (days ?? []).forEach((day, i) => {
      const col = Math.floor(i / 7);
      (cols[col] ??= []).push(day);
    });
    return cols;
  }, [days]);

  const stats = useMemo(() => {
    const list = days ?? [];
    const active = list.filter((d) => d.level > 0).length;
    const workouts = list.filter((d) => d.trained).length;
    const perfect = list.filter((d) => d.habits && d.habits.completed === d.habits.scheduled).length;
    return { active, workouts, perfect };
  }, [days]);

  if (!days) return <div className="h-32 animate-pulse rounded-lg bg-hud-raised/40" />;

  const width = weeks.length * (CELL + GAP);

  return (
    <div>
      <div ref={scroller} className="no-scrollbar overflow-x-auto pb-1">
        <svg width={width + 18} height={7 * (CELL + GAP) + 16} role="grid" aria-label="Actividad diaria del último año">
          {weeks.map((week, col) => {
            const first = week[0];
            const showMonth = first && (col === 0 || first.date.slice(5, 7) !== weeks[col - 1]?.[0]?.date.slice(5, 7));
            return (
              <g key={first?.date ?? col} transform={`translate(${18 + col * (CELL + GAP)}, 0)`} role="row">
                {showMonth && col < weeks.length - 1 && (
                  <text x={0} y={9} className="fill-hud-dim text-[9px]">
                    {formatMonthShort(first.date)}
                  </text>
                )}
                {week.map((day, row) => (
                  <rect
                    key={day.date}
                    role="gridcell"
                    tabIndex={-1}
                    aria-label={describe(day, gym)}
                    x={0}
                    y={14 + row * (CELL + GAP)}
                    width={CELL}
                    height={CELL}
                    rx={2.5}
                    fill={colorOf(day.level)}
                    stroke={selected?.date === day.date ? THEME.text : day.date === today ? THEME.dim : "none"}
                    strokeWidth={1}
                    className="cursor-pointer"
                    onClick={() => setSelected((s) => (s?.date === day.date ? null : day))}
                    onMouseEnter={() => setSelected(day)}
                  />
                ))}
              </g>
            );
          })}
          {[0, 2, 4].map((row) => (
            <text key={row} x={0} y={14 + row * (CELL + GAP) + 9} className="fill-hud-dim text-[9px]">
              {["L", "", "X", "", "V"][row]}
            </text>
          ))}
        </svg>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="min-h-5 text-xs text-hud-muted" aria-live="polite">
          {selected ? describe(selected, gym) : "Toca un día para ver el detalle"}
        </p>
        <div className="flex shrink-0 items-center gap-1 text-[10px] text-hud-dim">
          <span>Menos</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} aria-hidden className="size-2.5 rounded-[3px]" style={{ backgroundColor: colorOf(l) }} />
          ))}
          <span>Más</span>
        </div>
      </div>

      <dl className={cn("mt-3 grid gap-2 text-center", gym ? "grid-cols-3" : "grid-cols-2")}>
        {[
          ["Días activos", stats.active],
          ...(gym ? [["Entrenos", stats.workouts] as const] : []),
          ["Días al 100%", stats.perfect],
        ].map(([label, value]) => (
          <div key={label} className={cn("flex flex-col-reverse rounded-lg border border-hud-border bg-hud-bg/50 px-2 py-2")}>
            <dt className="text-[11px] text-hud-dim">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function describe(day: DayInfo, gym: boolean): string {
  const parts = [formatDayLong(day.date)];
  parts.push(day.habits ? `hábitos ${day.habits.completed}/${day.habits.scheduled}` : "sin hábitos programados");
  if (day.trained) parts.push("entreno ✓");
  else if (gym) parts.push("sin entreno");
  return parts.join(" · ");
}
