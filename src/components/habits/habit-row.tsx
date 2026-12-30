"use client";

import { Check, Flame, Link2, Minus, MoreHorizontal, Pencil, Snowflake } from "lucide-react";
import { useState } from "react";
import { HabitFormSheet } from "@/components/habits/habit-form";
import { AttributeBadge } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { ATTRIBUTE_META } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import { haptic } from "@/lib/feedback";
import { formatNumber, parseDecimal } from "@/lib/format";
import {
  freezeHabit,
  incrementHabit,
  setHabitValue,
  toggleBinaryHabit,
  type HabitChangeResult,
} from "@/lib/habits/actions";
import { formatStreak, isFlexible, type Streak } from "@/lib/habits/schedule";
import { cn } from "@/lib/utils";
import type { Habit, HabitLog, ISODate } from "@/types/db";

export interface HabitRowData {
  habit: Habit;
  log: HabitLog | undefined;
  yesterdayLog: HabitLog | undefined;
  yesterdayScheduled: boolean;
  streak: Streak;
  week: { done: number; target: number } | null;
  freezesLeft: number;
  freezesLeftYesterday: number;
}

/** Avisa de la XP ganada (y del bono diario si se acaba de conseguir). */
export function announce(habit: Habit, result: HabitChangeResult) {
  if (result.completedNow) {
    haptic("success");
    toast({ tone: "xp", title: `${habit.name} completado`, description: `+${result.xpDelta} XP ${ATTRIBUTE_META[habit.attribute].label}` });
  } else {
    haptic("tap");
  }
  if (result.bonusXp) {
    toast({ tone: "xp", title: "¡Todas las Main Quests del día!", description: `Bono +${result.bonusXp} XP ${ATTRIBUTE_META.WIL.label}` });
  }
}

export function HabitRow({ data, today }: { data: HabitRowData; today: ISODate }) {
  const { habit, log, streak, week } = data;
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const completed = !!log?.completed;
  const frozen = !!log?.is_frozen && !completed;
  const value = log?.current_value ?? 0;
  const color = ATTRIBUTE_META[habit.attribute].color;
  const weeklyDone = week ? week.done >= week.target : false;

  const run = async (action: () => Promise<HabitChangeResult>) => {
    try {
      announce(habit, await action());
    } catch (error) {
      console.error(error);
      toast({ tone: "error", title: "No se pudo guardar" });
    }
  };

  const meta = (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-hud-dim">
      <AttributeBadge attribute={habit.attribute} />
      {streak.count > 0 && (
        <span className="inline-flex items-center gap-0.5 font-mono text-attr-str-alt">
          <Flame className="size-3" aria-hidden />
          {formatStreak(streak)}
        </span>
      )}
      {week && (
        <span className={cn("font-mono", weeklyDone && "text-buff")}>
          {week.done}/{week.target} esta semana
        </span>
      )}
      {frozen && (
        <span className="inline-flex items-center gap-0.5 text-frost">
          <Snowflake className="size-3" aria-hidden /> Congelado
        </span>
      )}
      <span className="font-mono text-xp/80">+{habit.xp_reward} XP</span>
    </span>
  );

  const sheets = (
    <>
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={habit.name}>
        <HabitMenu
          key={value}
          data={data}
          today={today}
          onEdit={() => {
            setMenuOpen(false);
            setEditing(true);
          }}
          onDone={() => setMenuOpen(false)}
        />
      </Sheet>
      <HabitFormSheet open={editing} onClose={() => setEditing(false)} habit={habit} />
    </>
  );

  // Lo ya hecho ocupa una línea: deja sitio a lo que falta.
  if (completed) {
    const check = (
      <span className="grid size-6 place-items-center rounded-full text-hud-bg" style={{ backgroundColor: color }}>
        <Check className="size-3.5" strokeWidth={3} aria-hidden />
      </span>
    );
    return (
      <li className="flex min-h-12 items-center gap-1 pr-2 pl-1">
        {habit.type === "binary" ? (
          <button
            type="button"
            onClick={() => void run(() => toggleBinaryHabit(habit, today))}
            aria-pressed
            aria-label={`Desmarcar ${habit.name}`}
            className="grid size-11 shrink-0 place-items-center rounded-full"
          >
            {check}
          </button>
        ) : (
          <span className="grid size-11 shrink-0 place-items-center" role="img" aria-label="Completado">
            {check}
          </span>
        )}
        <p className="min-w-0 flex-1 truncate text-sm text-hud-muted">{habit.name}</p>
        {streak.count > 0 && (
          <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] text-attr-str-alt">
            <Flame className="size-3" aria-hidden />
            {formatStreak(streak)}
          </span>
        )}
        <span className="ml-1.5 shrink-0 font-mono text-[11px] text-xp/80">+{habit.xp_reward} XP</span>
        <Button size="icon-sm" variant="ghost" onClick={() => setMenuOpen(true)} aria-label={`Opciones de ${habit.name}`}>
          <MoreHorizontal />
        </Button>
        {sheets}
      </li>
    );
  }

  return (
    <li
      className={cn(
        "rounded-xl border bg-hud-panel transition-colors",
        frozen ? "border-frost/30" : "border-hud-border",
        (frozen || weeklyDone) && "opacity-70",
      )}
    >
      <div className="flex items-center gap-3 p-3">
        {habit.type === "binary" && (
          <button
            type="button"
            onClick={() => void run(() => toggleBinaryHabit(habit, today))}
            aria-pressed={false}
            aria-label={`Completar ${habit.name}`}
            className="grid size-9 shrink-0 place-items-center rounded-full border-2 transition-all border-hud-border hover:border-hud-dim"
          />
        )}
        {habit.type === "linked" && (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-dashed border-hud-border text-hud-dim"
            role="img"
            aria-label="Se completa al terminar un entreno"
          >
            <Link2 className="size-4" />
          </span>
        )}
        {habit.type === "quantitative" && (
          <span
            className="grid size-9 shrink-0 place-items-center rounded-full border-2 font-mono text-[10px] font-semibold border-hud-border text-hud-muted"
            aria-hidden
          >
            {`${Math.min(99, Math.floor((value / (habit.target_value || 1)) * 100))}%`}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{habit.name}</p>
          <div className="mt-1">{meta}</div>
          {habit.type === "linked" && (
            <p className="mt-1 text-[11px] text-hud-dim">Se completa al terminar un entreno.</p>
          )}
        </div>

        <Button size="icon-sm" variant="ghost" onClick={() => setMenuOpen(true)} aria-label={`Opciones de ${habit.name}`}>
          <MoreHorizontal />
        </Button>
      </div>

      {habit.type === "quantitative" && (
        <div className="px-3 pb-3">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-mono tabular-nums">
              {formatNumber(value, 1)} / {formatNumber(habit.target_value ?? 0, 1)} {habit.unit}
            </span>
          </div>
          <ProgressBar className="mt-1.5" value={value / (habit.target_value || 1)} color={color} label={`Progreso de ${habit.name}`} />
          <QuickIncrements habit={habit} value={value} today={today} className="mt-2.5" />
        </div>
      )}

      {sheets}
    </li>
  );
}

/** Botones para sumar o restar la cantidad de hoy. */
function QuickIncrements({ habit, value, today, className }: { habit: Habit; value: number; today: ISODate; className?: string }) {
  const steps = habit.quick_increments.length ? habit.quick_increments : [1];
  const change = async (delta: number) => {
    try {
      announce(habit, await incrementHabit(habit, today, delta));
    } catch (error) {
      console.error(error);
      toast({ tone: "error", title: "No se pudo guardar" });
    }
  };
  return (
    <div className={cn("flex gap-1.5", className)}>
      <Button size="sm" variant="ghost" disabled={value <= 0} onClick={() => void change(-steps[0])} aria-label={`Restar ${steps[0]}`}>
        <Minus />
      </Button>
      {steps.map((step) => (
        <Button key={step} size="sm" className="flex-1 font-mono" onClick={() => void change(step)}>
          +{formatNumber(step, 1)}
        </Button>
      ))}
    </div>
  );
}

function HabitMenu({
  data,
  today,
  onEdit,
  onDone,
}: {
  data: HabitRowData;
  today: ISODate;
  onEdit: () => void;
  onDone: () => void;
}) {
  const { habit, log, yesterdayLog, yesterdayScheduled } = data;
  const [exact, setExact] = useState(log ? String(log.current_value) : "");
  const completed = !!log?.completed;
  const frozen = !!log?.is_frozen;
  const yesterday = addDays(today, -1);
  const canFreezeYesterday =
    yesterdayScheduled && !isFlexible(habit) && !yesterdayLog?.completed && !yesterdayLog?.is_frozen && data.freezesLeftYesterday > 0;

  const freeze = async (date: ISODate, value: boolean) => {
    await freezeHabit(habit, date, value);
    haptic("tap");
    toast({ title: value ? "Día congelado: tu racha está a salvo" : "Congelación retirada" });
    onDone();
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-hud-muted">
        Congelaciones restantes este mes: <span className="font-mono text-hud-text">{data.freezesLeft}</span> de {habit.freezes_per_month}
      </p>

      {!completed &&
        (frozen ? (
          <Button className="w-full" onClick={() => void freeze(today, false)}>
            <Snowflake /> Descongelar hoy
          </Button>
        ) : (
          <Button className="w-full" disabled={data.freezesLeft === 0} onClick={() => void freeze(today, true)}>
            <Snowflake /> Congelar hoy (día de descanso)
          </Button>
        ))}
      {canFreezeYesterday && (
        <Button className="w-full" variant="outline" onClick={() => void freeze(yesterday, true)}>
          <Snowflake /> Congelar ayer para salvar la racha
        </Button>
      )}

      {habit.type === "quantitative" && completed && (
        <div>
          <p className="mb-2 font-mono text-sm tabular-nums">
            {formatNumber(log?.current_value ?? 0, 1)} / {formatNumber(habit.target_value ?? 0, 1)} {habit.unit}
          </p>
          <QuickIncrements habit={habit} value={log?.current_value ?? 0} today={today} />
        </div>
      )}

      {habit.type === "quantitative" && (
        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            value={exact}
            onChange={(e) => setExact(e.target.value)}
            aria-label={`Valor de hoy (${habit.unit ?? ""})`}
            placeholder={`Valor de hoy (${habit.unit ?? ""})`}
          />
          <Button
            onClick={async () => {
              const v = parseDecimal(exact);
              if (v === null) return;
              announce(habit, await setHabitValue(habit, today, v));
              onDone();
            }}
          >
            Fijar
          </Button>
        </div>
      )}

      <Button variant="ghost" className="w-full" onClick={onEdit}>
        <Pencil /> Editar hábito
      </Button>
    </div>
  );
}
