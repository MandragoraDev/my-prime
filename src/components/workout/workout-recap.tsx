"use client";

import { motion } from "motion/react";
import { Clock, Link2, ListChecks, Sparkles, Trophy, Weight } from "lucide-react";
import { AttributeBadge } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { formatDuration, formatNumber, formatVolume, formatWeight } from "@/lib/format";
import type { WorkoutRecap } from "@/lib/gym/workout";

/** Resumen post-entreno: duración, volumen, PRs, desglose de XP y hábitos vinculados. */
export function WorkoutRecapView({ recap, onClose }: { recap: WorkoutRecap; onClose: () => void }) {
  const tiles = [
    { icon: Clock, label: "Duración", value: formatDuration(recap.durationMs) },
    { icon: Weight, label: "Volumen", value: formatVolume(recap.volume) },
    { icon: ListChecks, label: "Series", value: String(recap.setsCompleted) },
    { icon: Trophy, label: "Récords", value: String(recap.prs.length) },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-5 pb-8">
      <div className="pt-4 text-center">
        <motion.div
          initial={{ scale: 0.5, rotate: -10 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 14 }}
          className="mx-auto grid size-16 place-items-center rounded-2xl border border-xp/50 bg-xp/10"
        >
          <Trophy className="size-8 text-xp" aria-hidden />
        </motion.div>
        <p className="mt-3 font-display text-xs font-semibold tracking-wider text-hud-muted">Entreno completado</p>
        <h1 className="mt-1 font-display text-2xl font-semibold tracking-wide">{recap.name}</h1>
        <p className="mt-1 font-mono text-3xl font-bold text-xp">+{formatNumber(recap.totalXp)} XP</p>
      </div>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex flex-col-reverse rounded-xl border border-hud-border bg-hud-panel p-3">
            <dt className="flex items-center gap-1.5 text-xs text-hud-dim">
              <Icon className="size-3.5" aria-hidden /> {label}
            </dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {recap.prs.length > 0 && (
        <section className="rounded-xl border border-attr-str-alt/50 bg-attr-str-alt/5 p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Trophy className="size-4 text-attr-str-alt" aria-hidden /> Golpes críticos
          </h2>
          <ul className="space-y-1.5 text-sm">
            {recap.prs.map((pr) => (
              <li key={pr.exerciseName} className="flex justify-between gap-3">
                <span className="truncate">{pr.exerciseName}</span>
                <span className="shrink-0 font-mono tabular-nums text-hud-muted">
                  {formatWeight(pr.weight)} × {pr.reps} · 1RM {formatNumber(pr.estimated1rm, 1)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-hud-border bg-hud-panel p-4">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Sparkles className="size-4 text-xp" aria-hidden /> Experiencia ganada
        </h2>
        <ul className="divide-y divide-hud-border text-sm">
          {recap.xp.map((x, i) => (
            <li key={`${x.label}-${i}`} className="flex items-center gap-2 py-2">
              <AttributeBadge attribute={x.attribute} />
              <span className="flex-1 truncate">{x.label}</span>
              <span className="font-mono text-xp tabular-nums">+{x.amount}</span>
            </li>
          ))}
          {recap.linkedHabits.map((h) => (
            <li key={h.name} className="flex items-center gap-2 py-2">
              <Link2 className="size-3.5 text-hud-accent" aria-hidden />
              <span className="flex-1 truncate">Hábito completado: {h.name}</span>
              <span className="font-mono text-xp tabular-nums">+{h.xp}</span>
            </li>
          ))}
          {recap.bonusXp && (
            <li className="flex items-center gap-2 py-2">
              <AttributeBadge attribute="WIL" />
              <span className="flex-1">Todas las Main Quests del día</span>
              <span className="font-mono text-xp tabular-nums">+{recap.bonusXp}</span>
            </li>
          )}
        </ul>
      </section>

      <Button variant="primary" size="lg" className="w-full" onClick={onClose}>
        Volver a Hoy
      </Button>
    </motion.div>
  );
}
