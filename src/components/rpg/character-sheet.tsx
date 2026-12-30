"use client";

import { Swords } from "lucide-react";
import type { ReactNode } from "react";
import { AttributeBars } from "@/components/rpg/attribute-bars";
import { LevelBadge } from "@/components/rpg/character-summary";
import { EffectsPanel } from "@/components/rpg/effects";
import { MuscleMap } from "@/components/rpg/muscle-map";
import { PixelHero } from "@/components/rpg/pixel-hero";
import { YearHeatmap } from "@/components/rpg/year-heatmap";
import { Eyebrow } from "@/components/ui/badges";
import { Panel } from "@/components/ui/panel";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useCharacter, useProfile } from "@/hooks/use-character";
import { ATTRIBUTES, ATTRIBUTE_META } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import { GEAR_TIER_LABEL, gearTier } from "@/lib/rpg/sprite";

/** Escenario del personaje: luz cálida, suelo de piedra y el sprite a escala ×5. */
function HeroStage({ classId, className: cls, level }: { classId: string; className: string; level: number }) {
  return (
    <div className="relative h-[176px] w-[132px] shrink-0 overflow-hidden rounded-xl border border-hud-border bg-hud-raised">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_38%,rgba(206,161,122,0.16),transparent_68%)]"
      />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-9 border-t border-hud-border/70 bg-hud-panel/80" />
      <PixelHero
        classId={classId}
        level={level}
        label={`Tu personaje: ${cls}, nivel ${level}`}
        className="absolute bottom-0 left-1/2 h-[170px] w-[120px] -translate-x-1/2"
      />
    </div>
  );
}

function Section({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <Panel>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </Panel>
  );
}

/** Hoja de personaje estilo WoW. */
export function CharacterSheet() {
  const character = useCharacter();
  const profile = useProfile();

  if (!character || !profile) return <div className="h-96 animate-pulse rounded-xl bg-hud-panel" />;

  const gym = profile.gym_enabled !== false;
  const { level, characterClass, rested, recentXp } = character;
  const recentTotal = ATTRIBUTES.reduce((s, a) => s + recentXp[a], 0);
  const gear = GEAR_TIER_LABEL[gearTier(level.level)];

  return (
    <div className="space-y-4">
      <Panel className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-20 size-64 rounded-full bg-[radial-gradient(circle,rgba(206,161,122,0.07),transparent_70%)]"
        />
        <div className="relative flex gap-4">
          <HeroStage classId={characterClass.id} className={characterClass.name} level={level.level} />
          <div className="flex min-w-0 flex-1 flex-col py-1">
            <p className="font-display text-xl leading-tight font-semibold tracking-wide break-words">{profile.username}</p>
            <p className="mt-2 flex items-start gap-1.5 text-sm leading-snug text-hud-muted">
              <Swords className="mt-0.5 size-3.5 shrink-0 text-hud-accent" aria-hidden />
              <span>{characterClass.name}</span>
            </p>
            <p className="mt-0.5 text-xs text-hud-dim">{characterClass.role}</p>
            <div className="mt-auto flex items-center gap-2.5 pt-3">
              <LevelBadge level={level.level} rested={rested} />
              <div className="min-w-0 text-xs leading-snug">
                <p className="font-medium text-hud-text">Equipo de {gear.name.toLowerCase()}</p>
                {gear.next && <p className="text-hud-dim">{gear.next}</p>}
              </div>
            </div>
          </div>
        </div>
        <div className="relative mt-4">
          <div className="mb-1.5 flex justify-between font-mono text-[11px] tabular-nums text-hud-muted">
            <span>Nivel {level.level}</span>
            <span>
              {formatNumber(level.current)} / {formatNumber(level.next)} XP
            </span>
          </div>
          <ProgressBar
            className="h-3"
            value={level.ratio}
            rested={rested}
            color="var(--color-xp)"
            label={`Experiencia hacia el nivel ${level.level + 1}`}
          />
          <p className="mt-1.5 text-[11px] text-hud-dim">
            {formatNumber(level.total)} XP totales
            {rested && <span className="ml-2 font-medium text-rested-text">· Rested XP activo (+10%)</span>}
          </p>
        </div>
      </Panel>

      <Section eyebrow="Atributos" title="Estadísticas">
        <AttributeBars character={character} />
      </Section>

      <Section eyebrow="Estado" title="Buffs y debuffs">
        <EffectsPanel effects={character.effects} gym={gym} />
      </Section>

      <Section eyebrow="Clase" title={characterClass.name}>
        <p className="text-sm text-hud-muted">{characterClass.description}</p>
        <p className="mt-3 text-xs text-hud-dim">XP de los últimos 30 días · {formatNumber(recentTotal)} en total</p>
        <ul className="mt-2 grid grid-cols-5 gap-1.5 text-center">
          {ATTRIBUTES.map((a) => {
            const dominant = characterClass.attributes.includes(a);
            return (
              <li
                key={a}
                className={dominant ? "rounded-lg border border-hud-accent/50 bg-hud-accent/5 py-2" : "rounded-lg border border-hud-border py-2"}
              >
                <span className="flex items-center justify-center gap-1 font-mono text-[10px] text-hud-muted">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: ATTRIBUTE_META[a].color }} />
                  {a}
                </span>
                <span className="block font-mono text-sm font-semibold tabular-nums">{formatNumber(recentXp[a])}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[11px] text-hud-dim">
          La clase se decide por tus 2 atributos con más XP reciente. Si todos están dentro de un 15%, eres Druida del Equilibrio.
        </p>
      </Section>

      {gym && (
        <Section eyebrow="Últimos 5 días" title="Mapa muscular">
          <MuscleMap />
        </Section>
      )}

      <Section eyebrow="Último año" title="Constancia diaria">
        <YearHeatmap />
      </Section>
    </div>
  );
}
