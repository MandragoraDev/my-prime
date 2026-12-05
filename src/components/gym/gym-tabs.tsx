import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "rutinas", href: "/gym", label: "Rutinas" },
  { id: "ejercicios", href: "/gym/ejercicios", label: "Ejercicios" },
  { id: "historial", href: "/gym/historial", label: "Historial" },
] as const;

export type GymTab = (typeof TABS)[number]["id"];

/** Sub-navegación del Gym. Cada página indica cuál es la activa (sin leer la URL). */
export function GymTabs({ active }: { active: GymTab }) {
  return (
    <nav aria-label="Secciones del gym" className="mb-4 flex rounded-lg border border-hud-border bg-hud-panel p-0.5">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === active ? "page" : undefined}
          className={cn(
            "flex-1 rounded-md py-2 text-center text-sm font-medium transition-colors",
            tab.id === active ? "bg-hud-raised text-hud-text" : "text-hud-dim hover:text-hud-muted",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
