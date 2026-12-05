"use client";

import { Pencil } from "lucide-react";
import { useMemo, useState } from "react";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { useProfile } from "@/hooks/use-character";
import { useToday } from "@/hooks/use-clock";
import { HEATMAP_EMPTY, THEME } from "@/lib/constants";
import { updateRow } from "@/lib/db/repo";
import { diffDays } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import type { ISODate } from "@/types/db";

const YEARS = 90;
const WEEKS = 52;
const CELL = 3;
const GAP = 1;
const STEP = CELL + GAP;
const LABEL_W = 16;

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Cumpleaños de `birth` en el año `year` (el 29 de febrero pasa al 28 en años no bisiestos). */
function birthdayIn(birth: ISODate, year: number): ISODate {
  const md = birth.slice(5);
  return md === "02-29" && !isLeap(year) ? `${year}-02-28` : `${year}-${md}`;
}

/** Años cumplidos y semanas desde el último cumpleaños (0–51). */
export function lifeWeeks(birth: ISODate, today: ISODate): { years: number; week: number; lived: number } {
  const year = Number(today.slice(0, 4));
  let last = birthdayIn(birth, year);
  if (last > today) last = birthdayIn(birth, year - 1);
  const years = Number(last.slice(0, 4)) - Number(birth.slice(0, 4));
  const week = Math.min(WEEKS - 1, Math.floor(diffDays(today, last) / 7));
  return { years, week, lived: years * WEEKS + week };
}

function cells(from: number, to: number): string {
  let d = "";
  for (let i = from; i < to; i++) {
    const x = LABEL_W + (i % WEEKS) * STEP;
    const y = Math.floor(i / WEEKS) * STEP;
    d += `M${x} ${y}h${CELL}v${CELL}h-${CELL}z`;
  }
  return d;
}

/** Memento mori: tu vida en semanas (90 años × 52 semanas). */
export function MementoMoriPanel() {
  const profile = useProfile();
  const today = useToday();
  const [editing, setEditing] = useState(false);
  const birth = profile?.birth_date ?? null;

  const grid = useMemo(() => {
    if (!birth || !today || birth > today) return null;
    const life = lifeWeeks(birth, today);
    const total = YEARS * WEEKS;
    const lived = Math.min(life.lived, total);
    return { life, lived, past: cells(0, lived), current: lived < total ? cells(lived, lived + 1) : "", future: cells(lived + 1, total) };
  }, [birth, today]);

  if (!profile || !today) return null;

  return (
    <Panel>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <Eyebrow>Memento mori</Eyebrow>
          <h2 className="font-semibold">Tu vida en semanas</h2>
        </div>
        {birth && !editing && (
          <Button size="icon-sm" variant="ghost" onClick={() => setEditing(true)} aria-label="Cambiar fecha de nacimiento">
            <Pencil />
          </Button>
        )}
      </div>

      {!birth || editing ? (
        <BirthDateForm
          profileId={profile.id}
          initial={birth}
          today={today}
          onDone={() => setEditing(false)}
          onCancel={birth ? () => setEditing(false) : undefined}
        />
      ) : grid ? (
        <>
          <svg
            viewBox={`0 0 ${LABEL_W + WEEKS * STEP} ${YEARS * STEP}`}
            className="mx-auto block w-full max-w-72"
            role="img"
            aria-label={`Semana ${formatNumber(grid.lived + 1)} de ${formatNumber(YEARS * WEEKS)}: cada fila es un año de vida.`}
          >
            {Array.from({ length: YEARS / 10 }, (_, i) => (
              <text key={i} x={0} y={i * 10 * STEP + CELL} fontSize={4} fill={THEME.dim} dominantBaseline="middle">
                {i * 10}
              </text>
            ))}
            <path d={grid.past} fill={THEME.dim} />
            <path d={grid.future} fill={HEATMAP_EMPTY} />
            {grid.current && <path d={grid.current} fill={THEME.accent} />}
          </svg>
          <p className="mt-3 text-sm">
            Vas por la semana <span className="font-mono tabular-nums">{formatNumber(grid.lived + 1)}</span> de{" "}
            <span className="font-mono tabular-nums">{formatNumber(YEARS * WEEKS)}</span> si llegas a los {YEARS}.
          </p>
          <p className="mt-1 text-xs text-hud-dim">
            Cada fila es un año; la casilla de bronce, esta semana. No para angustiarse: para no aplazar lo que importa.
          </p>
        </>
      ) : (
        <p className="text-sm text-hud-muted">La fecha de nacimiento es posterior a hoy.</p>
      )}
    </Panel>
  );
}

function BirthDateForm({
  profileId,
  initial,
  today,
  onDone,
  onCancel,
}: {
  profileId: string;
  initial: ISODate | null;
  today: ISODate;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [value, setValue] = useState(initial ?? "");
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= "1900-01-01" && value <= today;

  const save = async () => {
    if (!valid) return;
    await updateRow("profiles", profileId, { birth_date: value });
    toast({ tone: "success", title: "Fecha guardada" });
    onDone();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-hud-muted">
        «Memento mori»: recuerda que vas a morir. Los estoicos lo usaban para vivir hoy con intención. Con tu fecha de
        nacimiento verás tu vida en semanas.
      </p>
      <Field label="Fecha de nacimiento" hint="Solo se usa para este panel.">
        {(id) => <Input id={id} type="date" max={today} min="1900-01-01" value={value} onChange={(e) => setValue(e.target.value)} />}
      </Field>
      <div className="flex gap-2">
        {onCancel && (
          <Button className="flex-1" onClick={onCancel}>
            Cancelar
          </Button>
        )}
        <Button variant="primary" className="flex-1" disabled={!valid} onClick={() => void save()}>
          Guardar
        </Button>
      </div>
    </div>
  );
}
