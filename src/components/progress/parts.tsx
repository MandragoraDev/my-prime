"use client";

import { LineChart as LineIcon, Table2 } from "lucide-react";
import { CHART_SERIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Alterna entre gráfica y tabla (cada gráfica tiene su vista de tabla). */
export function TableToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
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

export function DataTable({ head, rows }: { head: string[]; rows: string[][] }) {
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

/** Barra horizontal fina (0–1) en el color de la serie primaria. */
export function MeterBar({ ratio, className }: { ratio: number; className?: string }) {
  return (
    <span
      className={cn("block h-2 overflow-hidden rounded-full", className)}
      style={{ backgroundColor: `color-mix(in oklab, ${CHART_SERIES.primary} 16%, transparent)` }}
    >
      <span
        className="block h-full rounded-full"
        style={{ width: `${Math.round(Math.min(1, Math.max(0, ratio)) * 100)}%`, backgroundColor: CHART_SERIES.primary }}
      />
    </span>
  );
}

/** Medidores horizontales: el % es la cifra; la barra solo la acompaña. */
export function MeterList({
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
            <MeterBar ratio={item.ratio ?? 0} />
            <span className="text-right font-mono tabular-nums text-hud-muted" title={item.detail}>
              {item.ratio === null ? "—" : `${Math.round(item.ratio * 100)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cifra de resumen pequeña (valor grande, etiqueta debajo). */
export function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-lg border border-hud-border bg-hud-bg/40 px-2.5 py-2">
      <dt className="text-[11px] text-hud-dim">{label}</dt>
      <dd className="font-mono text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
