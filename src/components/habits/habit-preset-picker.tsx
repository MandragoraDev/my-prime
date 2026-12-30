"use client";

import { Check } from "lucide-react";
import { ATTRIBUTE_META } from "@/lib/constants";
import type { HabitDraft } from "@/lib/habits/actions";
import { cn } from "@/lib/utils";

/** Cuadrícula de hábitos listos para elegir varios con un toque. */
export function HabitPresetPicker({
  presets,
  picked,
  onToggle,
}: {
  presets: readonly HabitDraft[];
  picked: readonly string[];
  onToggle: (name: string) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {presets.map((preset) => {
        const on = picked.includes(preset.name);
        const meta = ATTRIBUTE_META[preset.attribute];
        return (
          <li key={preset.name}>
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(preset.name)}
              className={cn(
                "flex min-h-14 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors",
                on ? "border-hud-accent/60 bg-hud-accent/10" : "border-hud-border bg-hud-panel hover:border-hud-dim/60",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm leading-tight font-medium">{preset.name}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-hud-muted">
                  <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
              </span>
              {on && <Check className="size-4 shrink-0 text-hud-accent" aria-hidden />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Añade el nombre si no está y lo quita si está. */
export const toggleName = (name: string) => (names: string[]) =>
  names.includes(name) ? names.filter((n) => n !== name) : [...names, name];
