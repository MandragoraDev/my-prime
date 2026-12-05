import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Tarjeta base del HUD. */
export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-xl border border-hud-border bg-hud-panel p-4", className)}
      {...props}
    />
  );
}
