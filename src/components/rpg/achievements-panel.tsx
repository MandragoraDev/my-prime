"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Award, ChevronDown, Lock } from "lucide-react";
import { useState } from "react";
import { MeterBar } from "@/components/progress/parts";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useToday } from "@/hooks/use-clock";
import { ATTRIBUTE_META, RARITY_META } from "@/lib/constants";
import { formatDayMonthYear, localDateOf } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { ACHIEVEMENT_XP, loadAchievements } from "@/lib/rpg/achievements";
import { cn } from "@/lib/utils";

/** Bloqueadas que se muestran sin desplegar: las más cercanas. */
const NEXT_LOCKED = 3;

/** Hazañas en la hoja de personaje: las conseguidas primero, luego las más cercanas. */
export function AchievementsPanel() {
  const today = useToday();
  const states = useLiveQuery(async () => (today ? loadAchievements(today) : undefined), [today]);
  const [showAll, setShowAll] = useState(false);
  if (!states) return null;

  const unlocked = states
    .filter((s) => s.unlockedAt)
    .sort((a, b) => (b.unlockedAt ?? "").localeCompare(a.unlockedAt ?? ""));
  const locked = states
    .filter((s) => !s.unlockedAt)
    .sort((a, b) => b.progress.value / b.progress.target - a.progress.value / a.progress.target);

  return (
    <Panel>
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <Eyebrow>Hazañas</Eyebrow>
          <h2 className="font-semibold">Logros del camino</h2>
        </div>
        <span className="font-mono text-sm text-hud-muted tabular-nums">
          {unlocked.length}/{states.length}
        </span>
      </div>
      <ul className="space-y-2">
        {[...unlocked, ...(showAll ? locked : locked.slice(0, NEXT_LOCKED))].map(({ def, progress, unlockedAt }) => {
          const rarity = RARITY_META[def.rarity];
          return (
            <li
              key={def.n}
              className={cn(
                "flex gap-3 rounded-lg border p-2.5",
                unlockedAt ? "border-hud-border bg-hud-raised/60" : "border-hud-border/70",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg border",
                  unlockedAt ? "bg-hud-bg/60" : "border-hud-border text-hud-dim",
                )}
                style={unlockedAt ? { borderColor: rarity.color, color: rarity.color } : undefined}
              >
                {unlockedAt ? <Award className="size-4.5" aria-hidden /> : <Lock className="size-4" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className={cn("text-sm font-medium", !unlockedAt && "text-hud-muted")}>{def.title}</p>
                  <span className="shrink-0 font-mono text-[11px] text-hud-dim tabular-nums">
                    +{ACHIEVEMENT_XP[def.rarity]} XP · {ATTRIBUTE_META[def.attribute].label}
                  </span>
                </div>
                <p className="text-xs text-hud-dim">{def.description}</p>
                {unlockedAt ? (
                  <p className="mt-1 text-[11px] text-hud-muted">
                    {rarity.label} · conseguida el {formatDayMonthYear(localDateOf(unlockedAt))}
                  </p>
                ) : (
                  <div className="mt-1.5 flex items-center gap-2">
                    <MeterBar ratio={progress.value / progress.target} className="h-1.5 flex-1" />
                    <span className="font-mono text-[11px] text-hud-dim tabular-nums">
                      {formatNumber(progress.value, 1)}/{formatNumber(progress.target)}
                    </span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {locked.length > NEXT_LOCKED && (
        <Button size="sm" variant="ghost" className="mt-2 w-full" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
          <ChevronDown className={cn("transition-transform", showAll && "rotate-180")} aria-hidden />
          {showAll ? "Ver menos" : `Ver todas (${states.length})`}
        </Button>
      )}
    </Panel>
  );
}
