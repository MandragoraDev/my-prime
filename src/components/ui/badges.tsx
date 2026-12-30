import type { ComponentProps, ReactNode } from "react";
import { ATTRIBUTE_META, RARITY_META } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Attribute, Rarity } from "@/types/db";

/** Etiqueta de atributo: punto de color + nombre (el texto nunca va en el color del dato). */
export function AttributeBadge({ attribute, className }: { attribute: Attribute; className?: string }) {
  const meta = ATTRIBUTE_META[attribute];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-hud-border bg-hud-bg/60 px-1.5 py-0.5 text-[10px] font-medium text-hud-muted",
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.label}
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
    <p className={cn("font-display text-xs font-semibold tracking-wider text-hud-muted", className)}>{children}</p>
  );
}

/** Título de sección en la letra romana de la marca. */
export function SectionTitle({ children, className, ...props }: ComponentProps<"h2">) {
  return (
    <h2 className={cn("font-display text-lg leading-tight font-semibold tracking-wide", className)} {...props}>
      {children}
    </h2>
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
