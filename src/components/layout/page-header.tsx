import type { ReactNode } from "react";
import { Ornament } from "@/components/ui/ornament";

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  /** Acciones alineadas a la derecha. */
  children?: ReactNode;
}) {
  return (
    <header className="mb-5 flex items-end justify-between gap-3">
      <div>
        {eyebrow && (
          <p className="font-display text-xs font-semibold tracking-wider text-hud-muted">{eyebrow}</p>
        )}
        <h1 className="font-display text-2xl font-semibold tracking-wide">{title}</h1>
        <Ornament className="mt-1" />
      </div>
      {children}
    </header>
  );
}
