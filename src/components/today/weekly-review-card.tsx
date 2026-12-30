"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ScrollText, X } from "lucide-react";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { useToday } from "@/hooks/use-clock";
import { db } from "@/lib/db/dexie";
import { formatDayMonth } from "@/lib/dates";
import { formatNumber, formatVolume } from "@/lib/format";
import { loadGymEnabled } from "@/lib/gym/enabled";
import {
  WEEKLY_REVIEW_SEEN_KEY,
  dismissWeeklyReview,
  hasActivity,
  loadWeeklyReview,
  reviewVisible,
} from "@/lib/review/weekly";
import { cn } from "@/lib/utils";

type Tone = "up" | "down" | "flat" | "neutral";

interface Stat {
  label: string;
  value: string;
  delta: string | null;
  tone: Tone;
}

function signed(value: number, digits: 0 | 1 = 0): string {
  const rounded = digits ? Math.round(value * 10) / 10 : Math.round(value);
  if (rounded === 0) return "=";
  return `${rounded > 0 ? "+" : "−"}${formatNumber(Math.abs(rounded), digits)}`;
}

function toneOf(diff: number): Tone {
  return diff > 0 ? "up" : diff < 0 ? "down" : "flat";
}

/** Examen semanal en Hoy (lunes y martes): la semana pasada frente a la anterior. */
export function WeeklyReviewCard() {
  const today = useToday();
  const data = useLiveQuery(async () => {
    if (!today) return null;
    const seen = (await db.meta.get(WEEKLY_REVIEW_SEEN_KEY))?.value;
    if (!reviewVisible(today, seen)) return null;
    const review = await loadWeeklyReview(today);
    return hasActivity(review.week) ? { ...review, gym: await loadGymEnabled() } : null;
  }, [today]);

  if (!today || !data) return null;
  const { week, previous, weight, gym } = data;

  const all: (Stat & { gym?: boolean })[] = [
    {
      gym: true,
      label: "Entrenos",
      value: formatNumber(week.workouts),
      delta: signed(week.workouts - previous.workouts),
      tone: toneOf(week.workouts - previous.workouts),
    },
    {
      gym: true,
      label: "Volumen",
      value: formatVolume(week.volume),
      delta: previous.volume > 0 ? `${signed(((week.volume - previous.volume) / previous.volume) * 100)} %` : null,
      tone: previous.volume > 0 ? toneOf(Math.round(((week.volume - previous.volume) / previous.volume) * 100)) : "neutral",
    },
    {
      label: "Hábitos",
      value: week.habits === null ? "—" : `${Math.round(week.habits * 100)} %`,
      delta:
        week.habits !== null && previous.habits !== null
          ? `${signed((week.habits - previous.habits) * 100)} pts`
          : null,
      tone:
        week.habits !== null && previous.habits !== null
          ? toneOf(Math.round((week.habits - previous.habits) * 100))
          : "neutral",
    },
    {
      label: "XP ganada",
      value: formatNumber(week.xp),
      delta: signed(week.xp - previous.xp),
      tone: toneOf(week.xp - previous.xp),
    },
    {
      gym: true,
      label: "Récords",
      value: formatNumber(week.prs),
      delta: signed(week.prs - previous.prs),
      tone: toneOf(week.prs - previous.prs),
    },
    {
      label: "Peso",
      value: weight ? `${formatNumber(weight.current, 1)} kg` : "—",
      delta: weight?.change != null ? `${signed(weight.change, 1)} kg` : null,
      // El peso no es mejor ni peor por subir o bajar: sin color.
      tone: "neutral",
    },
  ];
  const stats = all.filter((s) => gym || !s.gym);

  return (
    <section className="rounded-xl border border-hud-border bg-hud-panel p-3.5" aria-labelledby="weekly-review-title">
      <div className="mb-3 flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hud-raised text-hud-accent">
          <ScrollText className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <Eyebrow>Examen semanal</Eyebrow>
          <h2 id="weekly-review-title" className="font-semibold">
            Tu semana del {formatDayMonth(week.start)} al {formatDayMonth(week.end)}
          </h2>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          onClick={() => void dismissWeeklyReview(today)}
          aria-label="Cerrar el examen semanal"
        >
          <X />
        </Button>
      </div>

      <dl className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse rounded-lg border border-hud-border bg-hud-bg/40 px-2.5 py-2">
            <dt className="text-[11px] text-hud-dim">{s.label}</dt>
            <dd>
              <span className="block font-mono text-sm font-semibold tabular-nums">{s.value}</span>
              <span
                className={cn(
                  "block font-mono text-[11px] tabular-nums",
                  s.tone === "up" && "text-buff",
                  s.tone === "down" && "text-debuff",
                  (s.tone === "flat" || s.tone === "neutral") && "text-hud-dim",
                )}
              >
                {s.delta ?? " "}
              </span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-hud-dim">
        Comparado con la semana anterior. «No es que tengamos poco tiempo, sino que perdemos mucho.» — Séneca
      </p>
    </section>
  );
}
