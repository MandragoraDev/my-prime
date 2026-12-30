"use client";

import { useMemo } from "react";
import { BUST_VIEWBOX, SPRITE_HEIGHT, SPRITE_TOP, SPRITE_WIDTH, buildHeroSprite, type SpriteRun } from "@/lib/rpg/sprite";

function Runs({ runs }: { runs: SpriteRun[] }) {
  return runs.map((r) => <rect key={`${r.x}:${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={r.color} />);
}

/**
 * Personaje en pixel art según la clase y el nivel (lib/rpg/sprite.ts).
 * Respira (el torso baja 1 px) y parpadea; sin animación con «reducir movimiento».
 */
export function PixelHero({
  classId,
  level,
  crop = "full",
  label,
  className,
}: {
  classId: string;
  level: number;
  /** `full`: cuerpo entero (24×34). `bust`: cabeza y hombros (20×20). */
  crop?: "full" | "bust";
  label: string;
  className?: string;
}) {
  const sprite = useMemo(() => buildHeroSprite(classId, level), [classId, level]);
  return (
    <svg
      viewBox={crop === "full" ? `0 ${SPRITE_TOP} ${SPRITE_WIDTH} ${SPRITE_HEIGHT}` : BUST_VIEWBOX}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      className={className}
    >
      <Runs runs={sprite.shadow} />
      <Runs runs={sprite.feet} />
      <g className="hero-breathe">
        <Runs runs={sprite.body} />
        {sprite.lids.length > 0 && (
          <g className="hero-blink">
            <Runs runs={sprite.lids} />
          </g>
        )}
      </g>
      {sprite.aura.length > 0 && (
        <g className="hero-aura">
          <Runs runs={sprite.aura} />
        </g>
      )}
    </svg>
  );
}
