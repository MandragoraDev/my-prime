"use client";

import { useToday } from "@/hooks/use-clock";
import { maximOf } from "@/lib/stoic/maxims";

/** Máxima estoica del día, discreta, al principio de Hoy. */
export function DailyMaxim() {
  const today = useToday();
  if (!today) return <div className="h-14" aria-hidden />;
  const maxim = maximOf(today);
  return (
    <figure className="border-l-2 border-hud-accent/50 pl-3">
      <blockquote className="text-sm leading-relaxed text-hud-muted italic">«{maxim.text}»</blockquote>
      <figcaption className="mt-1 font-display text-[11px] tracking-wider text-hud-dim">
        {maxim.author} <span className="text-hud-dim/70">· {maxim.source}</span>
      </figcaption>
    </figure>
  );
}
