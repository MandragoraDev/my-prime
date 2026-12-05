"use client";

import { useMemo, useState } from "react";
import { DataTable, MeterBar, TableToggle } from "@/components/progress/parts";
import { Eyebrow } from "@/components/ui/badges";
import { Panel } from "@/components/ui/panel";
import { RELATIVE_MAX_REPS as MAX_REPS, relativeStrength } from "@/lib/body/relative";
import { addDays, formatDayMonthYear } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { BodyWeight, Exercise, ISODate, WorkoutSet } from "@/types/db";

/** Ventana de cálculo: el mejor 1RM de los últimos 90 días. */
const WINDOW_DAYS = 90;
/** Escala de las barras: 2× tu peso corporal llena la barra. */
const SCALE = 2;
const MAX_ROWS = 6;

/**
 * Fuerza relativa: 1RM estimado ÷ peso corporal del día de la serie. Solo
 * barra y mancuernas (en máquinas y poleas el peso no es comparable).
 */
export function RelativeStrengthPanel({
  sets,
  sessionDate,
  exercises,
  bodyWeights,
  today,
}: {
  sets: WorkoutSet[];
  sessionDate: Map<string, ISODate>;
  exercises: Map<string, Exercise>;
  bodyWeights: BodyWeight[];
  today: ISODate;
}) {
  const [table, setTable] = useState(false);

  const rows = useMemo(
    () => relativeStrength(sets, sessionDate, exercises, bodyWeights, addDays(today, -(WINDOW_DAYS - 1))),
    [sets, sessionDate, exercises, bodyWeights, today],
  );

  const top = rows.slice(0, MAX_ROWS);

  return (
    <Panel>
      <div className="mb-1 flex items-start justify-between gap-2">
        <div>
          <Eyebrow>Fuerza relativa</Eyebrow>
          <h2 className="font-semibold">Cuántas veces tu peso levantas</h2>
        </div>
        {rows.length > 0 && <TableToggle on={table} onChange={setTable} />}
      </div>
      <p className="mb-3 text-xs text-hud-dim">
        Se calcula sola con tus series de los últimos 90 días: 1RM estimado ÷ tu peso de ese momento. 1,0× es levantar tu
        propio peso. Solo barra y mancuernas.
      </p>

      {bodyWeights.length === 0 ? (
        <p className="py-4 text-center text-sm text-hud-muted">Registra tu peso para verla.</p>
      ) : rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-hud-muted">
          Completa series con barra o mancuernas (hasta {MAX_REPS} reps) para calcularla.
        </p>
      ) : table ? (
        <DataTable
          head={["Ejercicio", "Relativa", "1RM est.", "Peso corp.", "Fecha"]}
          rows={rows.map((r) => [
            r.name,
            `${formatNumber(r.ratio, 2)}×`,
            `${formatNumber(r.e1rm, 1)} kg`,
            `${formatNumber(r.bodyWeight, 1)} kg`,
            formatDayMonthYear(r.date),
          ])}
        />
      ) : (
        <ul className="space-y-3">
          {top.map((r) => (
            <li key={r.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{r.name}</span>
                <span className="font-mono font-semibold tabular-nums">{formatNumber(r.ratio, 2)}×</span>
              </div>
              <MeterBar ratio={r.ratio / SCALE} className="mt-1" />
              <p className="mt-1 text-[11px] text-hud-dim">
                1RM {formatNumber(r.e1rm, 1)} kg{r.perHand ? " (las dos mancuernas)" : ""} · peso {formatNumber(r.bodyWeight, 1)} kg
              </p>
            </li>
          ))}
          {rows.length > MAX_ROWS && (
            <li className="text-[11px] text-hud-dim">Y {rows.length - MAX_ROWS} más en la vista de tabla.</li>
          )}
        </ul>
      )}
    </Panel>
  );
}
