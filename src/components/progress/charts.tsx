"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type LabelProps,
  type TooltipContentProps,
  type TooltipValueType,
} from "recharts";
import { CHART_CHROME, CHART_SERIES, THEME } from "@/lib/constants";
import { formatCompact, formatNumber } from "@/lib/format";

/*
 * Gráficas de Progreso. Especificaciones (skill dataviz): líneas de 2 px con
 * marcadores ≥ 8 px y anillo del color de la superficie, barras ≤ 24 px con
 * extremo redondeado de 4 px, rejilla horizontal en línea fina y sólida, una
 * sola escala Y, leyenda con ≥ 2 series y etiqueta directa solo en el último
 * punto. El texto nunca va en el color de la serie.
 */

const SURFACE = CHART_CHROME.surface;
const TICK = { fill: CHART_CHROME.tick, fontSize: 11 };

function ChartTooltip({ active, payload, label, unit }: TooltipContentProps<TooltipValueType, string | number> & { unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-hud-border bg-hud-bg/95 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 text-hud-muted">{label}</p>
      <ul className="space-y-0.5">
        {payload.map((entry) => (
          <li key={String(entry.dataKey)} className="flex items-center gap-2">
            <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="font-mono font-semibold text-hud-text tabular-nums">
              {formatNumber(Number(entry.value), 1)} {unit}
            </span>
            <span className="text-hud-dim">{entry.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function endLabel(lastIndex: number) {
  function EndLabel(props: LabelProps) {
    const { x, y, index, value } = props;
    if (index !== lastIndex || typeof x !== "number" || typeof y !== "number") return <g />;
    return (
      <text x={x + 8} y={y} dy={4} fontSize={11} fill={THEME.text} className="tabular-nums">
        {formatNumber(Number(value), 1)}
      </text>
    );
  }
  return EndLabel;
}

export interface StrengthPoint {
  label: string;
  e1rm: number;
  max: number;
}

/** Evolución del 1RM estimado y del peso máximo (misma unidad → un solo eje). */
export function StrengthChart({ data, unit }: { data: StrengthPoint[]; unit: string }) {
  const last = data.length - 1;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 40, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={CHART_CHROME.grid} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: CHART_CHROME.axis }} minTickGap={16} />
          <YAxis tick={TICK} tickLine={false} axisLine={false} width={44} domain={["auto", "auto"]} />
          <Tooltip
            content={(props) => <ChartTooltip {...props} unit={unit} />}
            cursor={{ stroke: CHART_CHROME.tick, strokeWidth: 1 }}
          />
          <Legend
            verticalAlign="top"
            align="left"
            height={28}
            iconType="plainline"
            formatter={(value) => <span className="text-xs text-hud-muted">{value}</span>}
          />
          <Line
            type="monotone"
            dataKey="e1rm"
            name="1RM estimado"
            stroke={CHART_SERIES.secondary}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 4, fill: CHART_SERIES.secondary, stroke: SURFACE, strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: SURFACE, strokeWidth: 2 }}
            label={endLabel(last)}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="max"
            name="Peso máximo"
            stroke={CHART_SERIES.primary}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 4, fill: CHART_SERIES.primary, stroke: SURFACE, strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: SURFACE, strokeWidth: 2 }}
            label={endLabel(last)}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface TotalPoint {
  label: string;
  value: number;
}

/** Totales por periodo (semana o mes): una serie → un color. */
export function TotalsChart({ data, unit, name }: { data: TotalPoint[]; unit: string; name: string }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 4, bottom: 0, left: -4 }}>
          <CartesianGrid vertical={false} stroke={CHART_CHROME.grid} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: CHART_CHROME.axis }} minTickGap={8} />
          <YAxis
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={56}
            allowDecimals={false}
            tickFormatter={(v: number) => formatCompact(v)}
          />
          <Tooltip
            content={(props) => <ChartTooltip {...props} unit={unit} />}
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
          />
          <Bar dataKey="value" name={name} fill={CHART_SERIES.primary} maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Volumen total por semana o por mes. */
export function VolumeChart({ data }: { data: TotalPoint[] }) {
  return <TotalsChart data={data} unit="kg" name="Volumen" />;
}

export interface WeightPoint {
  label: string;
  kg: number;
}

/** Peso corporal por pesaje (una serie, sin leyenda: el título la nombra). */
export function BodyWeightChart({ data }: { data: WeightPoint[] }) {
  const last = data.length - 1;
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 40, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke={CHART_CHROME.grid} />
          <XAxis dataKey="label" tick={TICK} tickLine={false} axisLine={{ stroke: CHART_CHROME.axis }} minTickGap={16} />
          <YAxis
            tick={TICK}
            tickLine={false}
            axisLine={false}
            width={44}
            domain={[(min: number) => Math.floor(min - 1), (max: number) => Math.ceil(max + 1)]}
          />
          <Tooltip content={(props) => <ChartTooltip {...props} unit="kg" />} cursor={{ stroke: CHART_CHROME.tick, strokeWidth: 1 }} />
          <Line
            type="monotone"
            dataKey="kg"
            name="Peso"
            stroke={CHART_SERIES.primary}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            dot={{ r: 4, fill: CHART_SERIES.primary, stroke: SURFACE, strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: SURFACE, strokeWidth: 2 }}
            label={endLabel(last)}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
