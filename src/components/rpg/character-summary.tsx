"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EffectRow } from "@/components/rpg/effects";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useCharacter, useProfile } from "@/hooks/use-character";
import { THEME } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Insignia hexagonal con el nivel. */
export function LevelBadge({ level, size = "md", rested = false }: { level: number; size?: "md" | "lg"; rested?: boolean }) {
  return (
    <div className={cn("relative grid shrink-0 place-items-center", size === "lg" ? "size-20" : "size-12")}>
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <linearGradient id={`lvl-${size}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={rested ? THEME.restedFrom : THEME.accent} />
            <stop offset="1" stopColor={rested ? THEME.restedTo : THEME.accentDeep} />
          </linearGradient>
        </defs>
        <polygon
          points="24,2 43,13 43,35 24,46 5,35 5,13"
          fill={THEME.bg}
          stroke={`url(#lvl-${size})`}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className={cn("relative font-mono font-bold tabular-nums", size === "lg" ? "text-2xl" : "text-base")}>
        {level}
      </span>
      <span className="sr-only">Nivel {level}</span>
    </div>
  );
}

/** Cabecera compacta del personaje para "Hoy": nivel, nombre, clase, XP y buffs. */
export function CharacterSummary() {
  const character = useCharacter();
  const profile = useProfile();

  if (!character || !profile) {
    return <div className="h-[102px] animate-pulse rounded-xl border border-hud-border bg-hud-panel" />;
  }

  const { level, characterClass, effects, rested } = character;

  return (
    <div className="rounded-xl border border-hud-border bg-hud-panel p-3.5">
      <Link href="/personaje" className="flex items-center gap-3 rounded-lg">
        <LevelBadge level={level.level} rested={rested} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{profile.username}</p>
          <div className="mt-0.5 flex items-baseline justify-between gap-2">
            <p className="truncate text-xs text-hud-dim">{characterClass.name}</p>
            <span className="shrink-0 font-mono text-[11px] tabular-nums text-hud-muted">
              {formatNumber(level.current)} / {formatNumber(level.next)} XP
            </span>
          </div>
          <ProgressBar
            className="mt-2"
            value={level.ratio}
            color="var(--color-xp)"
            rested={rested}
            label={`Experiencia hacia el nivel ${level.level + 1}`}
          />
          {rested && <p className="mt-1 text-[11px] font-medium text-rested-text">Rested XP · +10% de experiencia</p>}
        </div>
        <ChevronRight className="size-4 shrink-0 text-hud-dim" aria-hidden />
      </Link>
      <EffectRow effects={effects} className={effects.length > 0 ? "mt-3" : undefined} />
    </div>
  );
}
