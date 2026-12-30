"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { WeightSheet } from "@/components/body/weight-sheet";
import { BodyWeightChart } from "@/components/progress/charts";
import { DataTable, MiniStat, TableToggle } from "@/components/progress/parts";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useGymEnabled } from "@/hooks/use-character";
import { formatDayMonth, formatDayMonthYear } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { BodyWeight, ISODate } from "@/types/db";

/** "+0,8 kg", "−1,2 kg", "±0 kg". */
function formatDelta(kg: number): string {
  const rounded = Math.round(kg * 10) / 10;
  const sign = rounded > 0 ? "+" : rounded < 0 ? "−" : "±";
  return `${sign}${formatNumber(Math.abs(rounded), 1)} kg`;
}

/** Peso corporal: último pesaje, cambios y evolución. */
export function BodyWeightPanel({ entries, today }: { entries: BodyWeight[]; today: ISODate }) {
  const gym = useGymEnabled();
  const [open, setOpen] = useState(false);
  const [table, setTable] = useState(false);

  const points = useMemo(
    () => entries.map((e) => ({ date: e.measured_on, label: formatDayMonth(e.measured_on), kg: e.weight_kg })),
    [entries],
  );
  const last = entries[entries.length - 1];
  const previous = entries[entries.length - 2];
  const first = entries[0];

  return (
    <Panel>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <Eyebrow>Cuerpo</Eyebrow>
          <h2 className="font-semibold">Peso corporal</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            <Plus aria-hidden /> Registrar
          </Button>
          {entries.length > 0 && <TableToggle on={table} onChange={setTable} />}
        </div>
      </div>

      {!last ? (
        <p className="py-6 text-center text-sm text-hud-muted">
          Pésate los lunes y aquí verás tu evolución.{gym && " También se usa para calcular tu fuerza relativa."}
        </p>
      ) : (
        <>
          <dl className="mb-3 grid grid-cols-3 gap-2">
            <MiniStat label={`Último · ${formatDayMonth(last.measured_on)}`} value={`${formatNumber(last.weight_kg, 1)} kg`} />
            <MiniStat label="Vs. anterior" value={previous ? formatDelta(last.weight_kg - previous.weight_kg) : "—"} />
            <MiniStat label="Desde el inicio" value={previous ? formatDelta(last.weight_kg - first.weight_kg) : "—"} />
          </dl>
          {table ? (
            <DataTable
              head={["Fecha", "Peso", "Cambio"]}
              rows={[...entries].reverse().map((e, i, list) => {
                const before = list[i + 1];
                return [
                  formatDayMonthYear(e.measured_on),
                  `${formatNumber(e.weight_kg, 1)} kg`,
                  before ? formatDelta(e.weight_kg - before.weight_kg) : "—",
                ];
              })}
            />
          ) : points.length < 2 ? (
            <p className="py-4 text-center text-sm text-hud-muted">Con dos pesajes o más verás la curva.</p>
          ) : (
            <BodyWeightChart data={points} />
          )}
        </>
      )}

      <WeightSheet open={open} onClose={() => setOpen(false)} today={today} />
    </Panel>
  );
}
