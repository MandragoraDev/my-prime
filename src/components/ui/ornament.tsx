import { cn } from "@/lib/utils";

/** Separador clásico: línea fina de bronce que se desvanece y un rombo en el centro. */
export function Ornament({ className, align = "start" }: { className?: string; align?: "start" | "center" }) {
  return (
    <div aria-hidden className={cn("flex items-center gap-1.5", align === "center" && "justify-center", className)}>
      <span className="h-px w-6 bg-gradient-to-r from-transparent to-hud-accent/50" />
      <span className="size-1.5 rotate-45 border border-hud-accent/70 bg-hud-accent/20" />
      <span className="h-px w-16 bg-gradient-to-r from-hud-accent/50 to-transparent" />
    </div>
  );
}
