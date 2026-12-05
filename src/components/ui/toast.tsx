"use client";

import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CheckCircle2, Info, Sparkles, Zap } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

export type ToastTone = "default" | "success" | "xp" | "crit" | "error";

export interface ToastItem {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
  action?: { label: string; onClick: () => void };
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

/** Muestra un aviso efímero. Se puede llamar desde cualquier sitio del cliente. */
export function toast(input: Omit<ToastItem, "id" | "tone"> & { tone?: ToastTone; durationMs?: number }): number {
  const id = nextId++;
  const { durationMs, tone = "default", ...rest } = input;
  items = [...items.slice(-2), { id, tone, ...rest }];
  emit();
  const duration = durationMs ?? (tone === "crit" ? 4200 : tone === "error" ? 5000 : 2800);
  setTimeout(() => dismissToast(id), duration);
  return id;
}

const EMPTY: ToastItem[] = [];

function useToasts(): ToastItem[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
    () => EMPTY,
  );
}

const ICON = {
  default: Info,
  success: CheckCircle2,
  xp: Sparkles,
  crit: Zap,
  error: AlertTriangle,
} satisfies Record<ToastTone, unknown>;

const TONE_CLASS: Record<ToastTone, string> = {
  default: "border-hud-border",
  success: "border-buff/40",
  xp: "border-xp/40",
  crit: "border-attr-str-alt/70 bg-gradient-to-r from-attr-str/25 via-hud-panel to-attr-str-alt/20",
  error: "border-debuff/50",
};

const ICON_CLASS: Record<ToastTone, string> = {
  default: "text-hud-accent",
  success: "text-buff",
  xp: "text-xp",
  crit: "text-attr-str-alt",
  error: "text-debuff",
};

export function Toaster() {
  const toasts = useToasts();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => {
          const Icon = ICON[t.tone];
          const crit = t.tone === "crit";
          return (
            <motion.div
              key={t.id}
              layout
              initial={crit ? { opacity: 0, scale: 0.6, y: -10 } : { opacity: 0, y: -16 }}
              animate={
                crit
                  ? { opacity: 1, scale: [0.6, 1.08, 1], y: 0, rotate: [0, -2, 2, -1, 0] }
                  : { opacity: 1, y: 0 }
              }
              exit={{ opacity: 0, y: -12, transition: { duration: 0.15 } }}
              transition={crit ? { duration: 0.5 } : { type: "spring", stiffness: 500, damping: 36 }}
              className={cn(
                "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-hud-panel/95 px-4 py-3 shadow-xl backdrop-blur",
                TONE_CLASS[t.tone],
              )}
              role={t.tone === "error" ? "alert" : "status"}
              onClick={() => dismissToast(t.id)}
            >
              <Icon className={cn("mt-0.5 size-5 shrink-0", ICON_CLASS[t.tone], crit && "animate-pulse")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-semibold", crit && "font-mono tracking-wide text-attr-str-alt")}>{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-hud-muted">{t.description}</p>}
              </div>
              {t.action && (
                <button
                  type="button"
                  className="shrink-0 rounded-md px-2 py-1 text-xs font-semibold text-hud-accent hover:bg-hud-raised"
                  onClick={(e) => {
                    e.stopPropagation();
                    t.action?.onClick();
                    dismissToast(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
