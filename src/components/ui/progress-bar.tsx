"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Barra horizontal de progreso. El carril es un paso más oscuro del mismo color
 * (como pide la guía de dataviz para medidores) para que el estado se lea entero.
 */
export function ProgressBar({
  value,
  color = "var(--color-hud-accent)",
  rested = false,
  className,
  label,
}: {
  /** 0–1 */
  value: number;
  color?: string;
  /** Estilo Rested XP: degradado azul → morado brillante. */
  rested?: boolean;
  className?: string;
  /** Nombre accesible. */
  label?: string;
}) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("relative h-2 w-full overflow-hidden rounded-full", className)}
      style={{ backgroundColor: rested ? "color-mix(in oklab, var(--color-rested-from) 18%, transparent)" : `color-mix(in oklab, ${color} 16%, transparent)` }}
    >
      <motion.div
        className={cn("absolute inset-y-0 left-0 rounded-full", rested && "rested-bar")}
        style={rested ? undefined : { backgroundColor: color }}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 22 }}
      />
    </div>
  );
}
