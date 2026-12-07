"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, ListChecks, Plus, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { DuplicateHabitsNotice } from "@/components/habits/duplicate-habits-notice";
import { HabitFormSheet } from "@/components/habits/habit-form";
import { HabitRow, type HabitRowData } from "@/components/habits/habit-row";
import { EmptyState, Eyebrow } from "@/components/ui/badges";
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
  const ratio = completion.scheduled ? completion.completed / completion.scheduled : 0;

  return (
    <section>
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <Eyebrow>Main Quests</Eyebrow>
          {completion.scheduled > 0 && (
            <p className="text-sm text-hud-muted">
              <span className="font-mono text-hud-text">
                {completion.completed}/{completion.scheduled}
              </span>{" "}
              completadas
            </p>
          )}
        </div>
        <div className="flex gap-1">
          <Button size="icon-sm" variant="ghost" onClick={() => setCreating(true)} aria-label="Nuevo hábito">
            <Plus />
          </Button>
          <Link
            href="/habitos"
            className="grid size-8 place-items-center rounded-lg text-hud-muted hover:bg-hud-raised hover:text-hud-text"
            aria-label="Gestionar hábitos"
          >
            <Settings2 className="size-4" />
          </Link>
        </div>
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
                <CheckCircle2 className="size-3.5" aria-hidden /> Bono +{XP_REWARDS.allMainQuestsBonus} WIL
              </>
            ) : (
              `Bono 100%: +${XP_REWARDS.allMainQuestsBonus} WIL`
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
              <Plus /> Nuevo hábito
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
            const rows = data.rows.filter((r) => r.habit.time_of_day === group);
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
        </div>
      )}

      <HabitFormSheet open={creating} onClose={() => setCreating(false)} />
    </section>
  );
}
