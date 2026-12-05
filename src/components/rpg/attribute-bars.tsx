"use client";

import { ProgressBar } from "@/components/ui/progress-bar";
import { ATTRIBUTES, ATTRIBUTE_META } from "@/lib/constants";
import { formatNumber } from "@/lib/format";
import type { CharacterState } from "@/lib/rpg/character";

/** Las 5 barras horizontales de atributos (spec §3: sin radar ni pentágono). */
export function AttributeBars({ character }: { character: CharacterState }) {
  return (
    <ul className="space-y-4">
      {ATTRIBUTES.map((attribute) => {
        const meta = ATTRIBUTE_META[attribute];
        const progress = character.attributes[attribute];
        return (
          <li key={attribute}>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: meta.color }} />
                <span className="text-sm font-medium">{meta.label}</span>
                <span className="font-mono text-[10px] tracking-wider text-hud-dim">{attribute}</span>
              </span>
              <span className="font-mono text-xs font-semibold text-hud-text">Nv {progress.level}</span>
            </div>
            <ProgressBar
              className="mt-1.5 h-2.5"
              value={progress.ratio}
              color={meta.color}
              label={`${meta.label}: ${progress.current} de ${progress.next} XP`}
            />
            <div className="mt-1 flex justify-between font-mono text-[11px] tabular-nums text-hud-dim">
              <span>
                {formatNumber(progress.current)} / {formatNumber(progress.next)} XP
              </span>
              <span>{formatNumber(progress.total)} XP total</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
