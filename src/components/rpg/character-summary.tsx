"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { EffectRow } from "@/components/rpg/effects";
import { PixelHero } from "@/components/rpg/pixel-hero";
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

/** Cabecera compacta del personaje para "Hoy": sprite, nombre, clase, XP que falta y buffs. */
export function CharacterSummary() {
  const character = useCharacter();
  const profile = useProfile();

  if (!character || !profile) {
    return <div className="h-[134px] animate-pulse rounded-xl border border-hud-border bg-hud-panel" />;
  }

  const { level, characterClass, effects, rested } = character;

  return (
    <div className="rounded-xl border border-hud-border bg-hud-panel p-3.5">
      <Link href="/personaje" className="flex items-center gap-3.5 rounded-lg">
        <div className="relative h-26 w-20 shrink-0 overflow-hidden rounded-lg border border-hud-border bg-hud-raised">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(206,161,122,0.16),transparent_68%)]"
          />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-5 border-t border-hud-border/70 bg-hud-panel/80" />
          <PixelHero
            classId={characterClass.id}
            level={level.level}
            label={`Tu personaje: ${characterClass.name}, nivel ${level.level}`}
            className="absolute bottom-0 left-1/2 h-[102px] w-18 -translate-x-1/2"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg leading-tight font-semibold tracking-wide">{profile.username}</p>
          <p className="mt-1 text-xs text-hud-muted">
            Nivel {level.level} · {characterClass.name}
          </p>
          <ProgressBar
            className="mt-2.5"
            value={level.ratio}
            color="var(--color-xp)"
            rested={rested}
            label={`Experiencia hacia el nivel ${level.level + 1}`}
          />
          <p className="mt-1.5 text-[11px] text-hud-dim">
            Te faltan <span className="font-mono text-hud-muted tabular-nums">{formatNumber(level.next - level.current)} XP</span> para el
            nivel {level.level + 1}
          </p>
          {rested && <p className="mt-1 text-[11px] font-medium text-rested-text">Rested XP · +10% de experiencia</p>}
        </div>
        <ChevronRight className="size-4 shrink-0 text-hud-dim" aria-hidden />
      </Link>
      <EffectRow effects={effects} className={effects.length > 0 ? "mt-3" : undefined} />
    </div>
  );
}
