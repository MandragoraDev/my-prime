"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, ListChecks, Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AddHabitSheet } from "@/components/habits/add-habit-sheet";
import { DuplicateHabitsNotice } from "@/components/habits/duplicate-habits-notice";
import { HabitRow, type HabitRowData } from "@/components/habits/habit-row";
import { EmptyState, SectionTitle } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useToday } from "@/hooks/use-clock";
import { TIME_OF_DAY_LABEL, XP_REWARDS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { addDays } from "@/lib/dates";
import { dailyBonusSourceId } from "@/lib/habits/actions";
import { findDuplicateHabits } from "@/lib/habits/duplicates";
import {
  dayCompletion,
  freezesLeft,
  getLogFor,
  habitStreak,
  indexLogs,
  isFlexible,
  isScheduledOn,
  weekProgress,
} from "@/lib/habits/schedule";
import { hasXpFrom } from "@/lib/rpg/xp";
import type { TimeOfDay } from "@/types/db";

const GROUPS: TimeOfDay[] = ["morning", "afternoon", "night", "any"];

/** Main Quests de hoy agrupadas por bloque horario. */
export function MainQuests() {
  const today = useToday();
  const [creating, setCreating] = useState(false);

  const data = useLiveQuery(async () => {
    if (!today) return undefined;
    const habits = (await db.habits.filter(alive).toArray()).sort((a, b) => a.order_index - b.order_index);
    const logs = await db.habit_logs.where("log_date").aboveOrEqual(addDays(today, -400)).filter(alive).toArray();
    const index = indexLogs(logs);
    const yesterday = addDays(today, -1);

    const rows: HabitRowData[] = habits
      .filter((h) => isScheduledOn(h, today))
      .map((habit) => ({
        habit,
        log: getLogFor(index, habit.id, today),
        yesterdayLog: getLogFor(index, habit.id, yesterday),
        yesterdayScheduled: isScheduledOn(habit, yesterday),
        streak: habitStreak(habit, index, today),
        week: isFlexible(habit) ? weekProgress(habit, index, today) : null,
        freezesLeft: freezesLeft(habit, logs, today),
        freezesLeftYesterday: freezesLeft(habit, logs, yesterday),
      }));

    return {
      rows,
      total: habits.length,
      duplicates: findDuplicateHabits(habits),
      completion: dayCompletion(habits, index, today),
      bonusEarned: await hasXpFrom("bonus", dailyBonusSourceId(today)),
    };
  }, [today]);

  if (!data || !today) return <div className="h-48 animate-pulse rounded-xl border border-hud-border bg-hud-panel" />;

  const { completion } = data;
  const doneRows = data.rows.filter((r) => r.log?.completed);
  const ratio = completion.scheduled ? completion.completed / completion.scheduled : 0;

  return (
    <section>
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <SectionTitle>Main Quests</SectionTitle>
          {completion.scheduled > 0 && (
            <p className="text-sm text-hud-muted">
              <span className="font-mono text-hud-text">
                {completion.completed}/{completion.scheduled}
              </span>{" "}
              completadas
            </p>
          )}
        </div>
        {data.total > 0 && (
          <Link
            href="/habitos"
            className="-my-1.5 flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs text-hud-muted hover:bg-hud-raised hover:text-hud-text"
          >
            <Settings2 className="size-3.5" aria-hidden /> Ordenar y editar
          </Link>
        )}
      </div>

      <DuplicateHabitsNotice groups={data.duplicates} />

      {completion.scheduled > 0 && (
        <div className="mb-3 flex items-center gap-3">
          <ProgressBar value={ratio} color="var(--color-attr-wil)" label="Main Quests completadas hoy" />
          <span
            className={
              data.bonusEarned
                ? "flex shrink-0 items-center gap-1 text-[11px] font-medium text-buff"
                : "shrink-0 font-mono text-[11px] text-hud-dim"
            }
          >
            {data.bonusEarned ? (
              <>
                <CheckCircle2 className="size-3.5" aria-hidden /> Bono +{XP_REWARDS.allMainQuestsBonus} XP
              </>
            ) : (
              `Todas: +${XP_REWARDS.allMainQuestsBonus} XP`
            )}
          </span>
        </div>
      )}

      {data.total === 0 ? (
        <EmptyState
          icon={<ListChecks />}
          title="Crea tus primeras Main Quests"
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus /> Añadir hábitos
            </Button>
          }
        >
          Hábitos diarios que suben tus atributos: agua, lectura, creatina, entrenar…
        </EmptyState>
      ) : data.rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hud-border p-4 text-center text-sm text-hud-muted">
          Hoy no toca ningún hábito. ¡Día libre!
        </p>
      ) : (
        <div className="space-y-4">
          {GROUPS.map((group) => {
            const rows = data.rows.filter((r) => r.habit.time_of_day === group && !r.log?.completed);
            if (rows.length === 0) return null;
            return (
              <div key={group}>
                <h3 className="mb-1.5 text-xs font-medium text-hud-dim">{TIME_OF_DAY_LABEL[group]}</h3>
                <ul className="space-y-2">
                  {rows.map((row) => (
                    <HabitRow key={row.habit.id} data={row} today={today} />
                  ))}
                </ul>
              </div>
            );
          })}
          {doneRows.length > 0 && (
            <div>
              <h3 className="mb-1.5 text-xs font-medium text-hud-dim">Completadas</h3>
              <ul className="divide-y divide-hud-border/60 rounded-xl border border-hud-border">
                {doneRows.map((row) => (
                  <HabitRow key={row.habit.id} data={row} today={today} />
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {data.total > 0 && (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-hud-border text-sm font-medium text-hud-muted transition-colors hover:border-hud-dim hover:text-hud-text"
        >
          <Plus className="size-4 text-hud-accent" aria-hidden /> Añadir hábito
        </button>
      )}

      <AddHabitSheet open={creating} onClose={() => setCreating(false)} />
    </section>
  );
}
