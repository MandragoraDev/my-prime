import type { ReactNode } from "react";
import { ATTRIBUTE_META, RARITY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Attribute, Rarity } from "@/types/db";

/** Etiqueta de atributo: punto de color + código (el texto nunca va en el color del dato). */
export function AttributeBadge({ attribute, className, showLabel = false }: { attribute: Attribute; className?: string; showLabel?: boolean }) {
  const meta = ATTRIBUTE_META[attribute];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-hud-border bg-hud-bg/60 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-hud-muted",
        className,
      )}
      title={meta.label}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {showLabel ? meta.label : attribute}
    </span>
  );
}

export function RarityBadge({ rarity, className }: { rarity: Rarity; className?: string }) {
  const meta = RARITY_META[rarity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-hud-text",
        className,
      )}
      style={{ backgroundColor: `color-mix(in oklab, ${meta.color} 22%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${meta.color} 55%, transparent)` }}
    >
      {meta.label}
    </span>
  );
}

export function XpBadge({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={cn("font-mono text-xs font-semibold tabular-nums text-xp", className)}>
      +{amount} XP
    </span>
  );
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("font-mono text-[11px] uppercase tracking-[0.2em] text-hud-dim", className)}>{children}</p>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center rounded-xl border border-dashed border-hud-border px-5 py-8 text-center", className)}>
      {icon && <div className="mb-3 text-hud-dim [&_svg]:size-7">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-xs text-sm text-hud-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
