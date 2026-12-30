"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { CalendarCheck, Dumbbell, Shield, TrendingUp, type LucideIcon } from "lucide-react";
import { useGymEnabled } from "@/hooks/use-character";
import { cn } from "@/lib/utils";

const TABS: readonly { href: string; label: string; icon: LucideIcon; also?: readonly string[] }[] = [
  { href: "/", label: "Hoy", icon: CalendarCheck, also: ["/habitos"] },
  { href: "/gym", label: "Gym", icon: Dumbbell },
  { href: "/personaje", label: "Personaje", icon: Shield, also: ["/ajustes"] },
  { href: "/progreso", label: "Progreso", icon: TrendingUp },
];

function matches(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function isActive(pathname: string, tab: (typeof TABS)[number]): boolean {
  return matches(pathname, tab.href) || (tab.also ?? []).some((href) => matches(pathname, href));
}

/** Barra de pestañas fija, pensada para usarse con el pulgar. */
export function BottomNav() {
  const gym = useGymEnabled();
  return <TabBar pathname={usePathname()} tabs={gym ? TABS : TABS.filter((tab) => tab.href !== "/gym")} />;
}

/** Misma barra sin pestaña activa, para el fallback de Suspense durante el prerender. */
export function BottomNavFallback() {
  return <TabBar pathname={null} tabs={TABS} />;
}

function TabBar({ pathname, tabs }: { pathname: string | null; tabs: typeof TABS }) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hud-border bg-hud-bg/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className={cn("mx-auto grid max-w-2xl", tabs.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
        {tabs.map((tab) => {
          const { href, label, icon: Icon } = tab;
          const active = pathname !== null && isActive(pathname, tab);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium tracking-wide transition-colors",
                  active ? "text-hud-text" : "text-hud-dim hover:text-hud-muted",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-indicator"
                    className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-hud-accent"
                    transition={{ type: "spring", stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon className={cn("size-5", active && "text-hud-accent")} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
