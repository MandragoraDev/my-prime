import { db } from "@/lib/db/dexie";
import { alive, softDeleteRow, updateRow } from "@/lib/db/repo";
import { syncDailyBonus } from "@/lib/habits/actions";
import { serialize } from "@/lib/lock";
import { refreshProfile, revokeXp } from "@/lib/rpg/xp";
import { toLocalISODate } from "@/lib/utils";
import type { Habit, HabitLog } from "@/types/db";

/**
 * Hábitos repetidos: el mismo hábito creado en dos dispositivos antes de
 * enlazarlos a la misma cuenta (o con un doble toque) acaba como dos filas con
 * ids distintos. Aquí se detectan y se fusionan sin perder historial ni
 * duplicar XP.
 */

function normalize(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function keyOf(habit: Habit): string {
  return [normalize(habit.name), habit.type, normalize(habit.unit), habit.linked_event ?? ""].join("|");
}

/** Grupos de hábitos vivos que son el mismo (nombre, tipo y unidad), con 2 o más copias. */
export function findDuplicateHabits(habits: Habit[]): Habit[][] {
  const groups = new Map<string, Habit[]>();
  for (const habit of habits) {
    if (!alive(habit)) continue;
    const key = keyOf(habit);
    groups.set(key, [...(groups.get(key) ?? []), habit]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** Cuánto "vale" un registro: completado > congelado > con progreso. */
function score(log: HabitLog): number {
  return (log.completed ? 2_000_000 : 0) + (log.is_frozen ? 1_000_000 : 0) + log.current_value;
}

/**
 * Fusiona un grupo de copias en una sola: se queda la que tiene más días
 * completados (o la más antigua), recibe los registros de las demás y, si dos
 * copias tienen registro el mismo día, conserva el mejor y revierte la XP del
 * otro. Las copias se borran.
 */
export function mergeHabitGroup(group: Habit[]): Promise<void> {
  return serialize("habits:merge", async () => {
    const habits = (await db.habits.bulkGet(group.map((h) => h.id))).filter((h): h is Habit => alive(h));
    if (habits.length < 2) return;

    const logsOf = new Map<string, HabitLog[]>();
    for (const habit of habits) {
      logsOf.set(habit.id, (await db.habit_logs.where("habit_id").equals(habit.id).toArray()).filter(alive));
    }
    const completed = (h: Habit) => (logsOf.get(h.id) ?? []).filter((l) => l.completed).length;
    const [keeper, ...copies] = [...habits].sort(
      (a, b) => completed(b) - completed(a) || a.created_at.localeCompare(b.created_at),
    );

    const byDate = new Map((logsOf.get(keeper.id) ?? []).map((l) => [l.log_date, l]));
    for (const copy of copies) {
      for (const log of logsOf.get(copy.id) ?? []) {
        const current = byDate.get(log.log_date);
        if (!current) {
          await updateRow("habit_logs", log.id, { habit_id: keeper.id });
          byDate.set(log.log_date, { ...log, habit_id: keeper.id });
          continue;
        }
        const [winner, loser] = score(log) > score(current) ? [log, current] : [current, log];
        await revokeXp("habit", loser.id);
        await softDeleteRow("habit_logs", loser.id);
        if (winner.id === log.id) await updateRow("habit_logs", log.id, { habit_id: keeper.id });
        byDate.set(log.log_date, { ...winner, habit_id: keeper.id });
      }
      await softDeleteRow("habits", copy.id);
    }

    // Con una copia menos, hoy puede pasar a estar al 100 %.
    await syncDailyBonus(toLocalISODate());
    await refreshProfile();
  });
}
