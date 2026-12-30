"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowDown, ArrowUp, Link2, ListChecks, Plus, ToggleLeft, Hash } from "lucide-react";
import { useState } from "react";
import { AddHabitSheet } from "@/components/habits/add-habit-sheet";
import { HabitFormSheet } from "@/components/habits/habit-form";
import { AttributeBadge, EmptyState } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { TIME_OF_DAY_LABEL } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { formatNumber } from "@/lib/format";
import { moveHabit } from "@/lib/habits/actions";
import { frequencyLabel } from "@/lib/habits/schedule";
import { cn } from "@/lib/utils";
import type { Habit, HabitType } from "@/types/db";

const TYPE_ICON: Record<HabitType, typeof Hash> = { binary: ToggleLeft, quantitative: Hash, linked: Link2 };

/** Gestión de hábitos: crear, editar, pausar y ordenar. */
export function HabitManager() {
  const habits = useLiveQuery(async () =>
    (await db.habits.filter(alive).toArray()).sort((a, b) => a.order_index - b.order_index),
  );
  const [editing, setEditing] = useState<Habit | null>(null);
  const [creating, setCreating] = useState(false);

  if (!habits) return <div className="h-40 animate-pulse rounded-xl bg-hud-panel" />;

  return (
    <div className="space-y-3">
      {habits.length === 0 ? (
        <EmptyState
          icon={<ListChecks />}
          title="Sin hábitos"
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus /> Añadir hábitos
            </Button>
          }
        >
          Empieza con una plantilla: agua, lectura, creatina o entrenar.
        </EmptyState>
      ) : (
        <ul className="space-y-2">
          {habits.map((habit, i) => {
            const Icon = TYPE_ICON[habit.type];
            return (
              <li
                key={habit.id}
                className={cn("flex items-center gap-2 rounded-xl border border-hud-border bg-hud-panel p-3", !habit.is_active && "opacity-55")}
              >
                <button type="button" onClick={() => setEditing(habit)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hud-raised text-hud-muted">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {habit.name}
                      {!habit.is_active && <span className="ml-2 text-xs font-normal text-hud-dim">(pausado)</span>}
                    </span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-hud-dim">
                      <AttributeBadge attribute={habit.attribute} />
                      <span>{frequencyLabel(habit)}</span>
                      <span>· {TIME_OF_DAY_LABEL[habit.time_of_day]}</span>
                      {habit.type === "quantitative" && (
                        <span>
                          · {formatNumber(habit.target_value ?? 0, 1)} {habit.unit}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
                <div className="flex flex-col">
                  <Button size="icon-sm" variant="ghost" disabled={i === 0} onClick={() => void moveHabit(habit.id, -1)} aria-label={`Subir ${habit.name}`}>
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    disabled={i === habits.length - 1}
                    onClick={() => void moveHabit(habit.id, 1)}
                    aria-label={`Bajar ${habit.name}`}
                  >
                    <ArrowDown />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {habits.length > 0 && (
        <Button className="w-full" onClick={() => setCreating(true)}>
          <Plus /> Añadir hábitos
        </Button>
      )}
      <AddHabitSheet open={creating} onClose={() => setCreating(false)} />
      <HabitFormSheet open={editing !== null} onClose={() => setEditing(null)} habit={editing ?? undefined} />
    </div>
  );
}
