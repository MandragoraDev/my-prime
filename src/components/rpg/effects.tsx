"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bone, Brain, Droplets, Flame, Sparkles, type LucideIcon } from "lucide-react";
import { useState } from "react";
import type { ActiveEffect, EffectId } from "@/lib/rpg/character";
import { cn } from "@/lib/utils";

export const EFFECT_ICON: Record<EffectId, LucideIcon> = {
  iron_fury: Flame,
  optimal_hydration: Droplets,
  unstoppable_streak: Sparkles,
  rusty_mind: Brain,
  atrophy: Bone,
};

function EffectIcon({ effect, className }: { effect: ActiveEffect; className?: string }) {
  const Icon = EFFECT_ICON[effect.id];
  return (
    <span
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-lg border",
        effect.kind === "buff" ? "border-buff/60 bg-buff/10 text-buff" : "border-debuff/45 bg-debuff/10 text-debuff",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

/** Fila compacta de buffs/debuffs. Tocar un icono despliega qué lo activó y qué hace. */
export function EffectRow({ effects, className }: { effects: ActiveEffect[]; className?: string }) {
  const [selected, setSelected] = useState<EffectId | null>(null);
  const current = effects.find((e) => e.id === selected) ?? null;

  if (effects.length === 0) return null;

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-1.5">
        {effects.map((effect) => (
          <button
            key={effect.id}
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setSelected((s) => (s === effect.id ? null : effect.id));
            }}
            aria-expanded={selected === effect.id}
            aria-label={`${effect.name}: ${effect.effect}`}
            className={cn(
              "flex items-center gap-1.5 rounded-lg border py-1 pr-2.5 pl-1 text-xs font-medium transition-colors",
              effect.kind === "buff"
                ? "border-buff/50 bg-buff/5 hover:bg-buff/10"
                : "border-debuff/40 bg-debuff/5 hover:bg-debuff/10",
              selected === effect.id && "ring-1 ring-hud-accent/50",
            )}
          >
            <EffectIcon effect={effect} className="size-6 rounded-md border-0 bg-transparent" />
            {effect.name}
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <EffectDetail effect={current} className="mt-2" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function EffectDetail({ effect, className }: { effect: ActiveEffect; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-lg border bg-hud-bg/70 px-3 py-2 text-xs",
        effect.kind === "buff" ? "border-buff/40" : "border-debuff/35",
        className,
      )}
    >
      <p className="font-medium text-hud-text">{effect.effect}</p>
      <p className="mt-0.5 text-hud-muted">Activado por: {effect.cause}</p>
    </div>
  );
}

/** Panel completo de la hoja de personaje. */
export function EffectsPanel({ effects, gym }: { effects: ActiveEffect[]; gym: boolean }) {
  if (effects.length === 0) {
    return (
      <p className="text-sm text-hud-muted">
        Sin efectos activos. {gym ? "Entrena 3 veces en una semana o mantén" : "Mantén"} tus hábitos al 80% durante 3 días para
        activar buffs.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {effects.map((effect) => (
        <li
          key={effect.id}
          className={cn(
            "flex gap-3 rounded-lg border bg-hud-bg/50 p-3",
            effect.kind === "buff" ? "border-buff/50" : "border-debuff/40",
          )}
        >
          <EffectIcon effect={effect} />
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              {effect.name}
              <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-hud-dim">
                {effect.kind === "buff" ? "Buff" : "Debuff"}
              </span>
            </p>
            <p className="text-xs text-hud-text">{effect.effect}</p>
            <p className="mt-0.5 text-xs text-hud-dim">Activado por: {effect.cause}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
