import { db } from "@/lib/db/dexie";
import { alive, insertRows, insertRow, softDeleteRows, updateRow } from "@/lib/db/repo";
import { DAY_MS, addDays, localDateOf, parseISODate, startOfWeek } from "@/lib/dates";
import { loadGymEnabled } from "@/lib/gym/enabled";
import { getLogFor, indexLogs, isFlexible, isScheduledOn, weekProgress } from "@/lib/habits/schedule";
import { serialize } from "@/lib/lock";
import { awardXp, refreshProfile, revokeXp } from "@/lib/rpg/xp";
import { ATTRIBUTES } from "@/lib/constants";
import { nowIso } from "@/lib/utils";
import type { Attribute, DailySideQuest, ISODate, Rarity, SideQuest, SideQuestSlot, UUID } from "@/types/db";

/**
 * Tablón de Side Quests (spec §4.B.3): 3 misiones al día.
 *  1. Correctiva: el atributo con menos XP en los últimos 7 días (común o rara).
 *  2. Contextual: `gym_day` si hoy toca entrenar; si no, `home` o `any`.
 *  3. Comodín: aleatoria, evitando repetir lo de los últimos 7 días, con baja probabilidad de épica.
 */

/** Catálogo disponible: sin gym, no salen las misiones de día de entreno. */
async function availableQuests(): Promise<SideQuest[]> {
  const gym = await loadGymEnabled();
  return db.side_quest_catalog.filter((q) => alive(q) && (gym || q.context !== "gym_day")).toArray();
}

export const SLOT_ORDER: SideQuestSlot[] = ["corrective", "contextual", "wildcard"];

const RECENT_DAYS = 7;

type RarityWeights = Partial<Record<Rarity, number>>;

function pick<T>(items: T[]): T | undefined {
  return items[Math.floor(Math.random() * items.length)];
}

function rollRarity(weights: RarityWeights, available: Set<Rarity>): Rarity | undefined {
  const entries = (Object.entries(weights) as [Rarity, number][]).filter(([r, w]) => w > 0 && available.has(r));
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [rarity, weight] of entries) {
    roll -= weight;
    if (roll < 0) return rarity;
  }
  return entries[0]?.[0];
}

/** ¿Hay entreno pendiente hoy? Según los hábitos vinculados al gym o, si no hay, la rutina reciente. */
export async function isGymDay(date: ISODate): Promise<boolean> {
  const linked = await db.habits
    .filter((h) => alive(h) && h.type === "linked" && h.linked_event === "on_workout_complete" && isScheduledOn(h, date))
    .toArray();

  if (linked.length > 0) {
    const logs = await db.habit_logs.where("log_date").between(startOfWeek(date), date, true, true).filter(alive).toArray();
    const index = indexLogs(logs);
    return linked.some((h) => {
      if (isFlexible(h)) {
        const { done, target } = weekProgress(h, index, date);
        return done < target;
      }
      return !getLogFor(index, h.id, date)?.completed;
    });
  }

  const templates = await db.workout_templates.filter((t) => alive(t) && t.is_active).count();
  if (templates === 0) return false;
  const yesterday = addDays(date, -1);
  const trainedYesterday = await db.workout_sessions
    .filter((s) => alive(s) && !!s.finished_at && localDateOf(s.finished_at) === yesterday)
    .count();
  return trainedYesterday === 0;
}

async function planQuests(date: ISODate): Promise<{ quest: SideQuest; slot: SideQuestSlot }[]> {
  const catalog = await availableQuests();
  if (catalog.length === 0) return [];

  const recentRows = await db.daily_side_quests
    .where("assigned_date")
    .between(addDays(date, -RECENT_DAYS), date, true, false)
    .filter(alive)
    .toArray();
  const recent = new Set(recentRows.map((r) => r.quest_id));

  const since = new Date(parseISODate(date).getTime() - RECENT_DAYS * DAY_MS).toISOString();
  const ledger = await db.xp_ledger.where("created_at").aboveOrEqual(since).filter(alive).toArray();
  const xp: Record<Attribute, number> = { STR: 0, AGI: 0, INT: 0, STA: 0, WIL: 0 };
  for (const entry of ledger) xp[entry.attribute] += entry.amount;
  const minXp = Math.min(...ATTRIBUTES.map((a) => xp[a]));
  const weakest = pick(ATTRIBUTES.filter((a) => xp[a] === minXp)) ?? "WIL";

  const gymDay = (await loadGymEnabled()) && (await isGymDay(date));
  const chosen = new Set<UUID>();

  const choose = (filter: (q: SideQuest) => boolean, weights: RarityWeights): SideQuest | undefined => {
    const pool = catalog.filter((q) => filter(q) && !chosen.has(q.id));
    if (pool.length === 0) return undefined;
    const fresh = pool.filter((q) => !recent.has(q.id));
    const base = fresh.length > 0 ? fresh : pool;
    const rarity = rollRarity(weights, new Set(base.map((q) => q.rarity)));
    const quest = pick(base.filter((q) => q.rarity === rarity)) ?? pick(base);
    if (quest) chosen.add(quest.id);
    return quest;
  };

  const plan: { quest: SideQuest | undefined; slot: SideQuestSlot }[] = [
    { slot: "corrective", quest: choose((q) => q.attribute === weakest && q.rarity !== "epic", { common: 70, rare: 30 }) },
    {
      slot: "contextual",
      quest: choose((q) => (gymDay ? q.context === "gym_day" : q.context !== "gym_day"), { common: 60, rare: 35, epic: 5 }),
    },
    { slot: "wildcard", quest: choose(() => true, { common: 60, rare: 30, epic: 10 }) },
  ];
  return plan.filter((p): p is { quest: SideQuest; slot: SideQuestSlot } => p.quest !== undefined);
}

/** Genera las misiones del día si aún no existen. Idempotente entre pestañas. */
export function ensureDailyQuests(date: ISODate): Promise<void> {
  return serialize(`quests:${date}`, async () => {
    const existing = await db.daily_side_quests.where("assigned_date").equals(date).filter(alive).count();
    if (existing > 0) return;
    const plan = await planQuests(date);
    if (plan.length === 0) return;
    await db.transaction("rw", [db.daily_side_quests, db.sync_queue], async () => {
      const again = await db.daily_side_quests.where("assigned_date").equals(date).filter(alive).count();
      if (again > 0) return;
      await insertRows(
        "daily_side_quests",
        plan.map(({ quest, slot }) => ({
          quest_id: quest.id,
          assigned_date: date,
          slot,
          completed: false,
          rerolled: false,
          completed_at: null,
        })),
      );
    });
  });
}

/** Misiones visibles del día: sin las cambiadas por reroll y una por hueco. */
export function visibleQuests(rows: DailySideQuest[]): DailySideQuest[] {
  const bySlot = new Map<SideQuestSlot, DailySideQuest>();
  for (const row of [...rows].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    if (row.deleted_at || row.rerolled) continue;
    if (!bySlot.has(row.slot)) bySlot.set(row.slot, row);
  }
  return SLOT_ORDER.flatMap((slot) => bySlot.get(slot) ?? []);
}

export function rerollUsed(rows: DailySideQuest[]): boolean {
  return rows.some((r) => !r.deleted_at && r.rerolled);
}

/** Reroll diario gratuito: cambia una misión no completada por otra de la misma rareza. */
export async function rerollQuest(dailyId: UUID): Promise<SideQuest | null> {
  const dsq = await db.daily_side_quests.get(dailyId);
  if (!alive(dsq) || dsq.completed || dsq.rerolled) return null;

  return serialize(`quests:${dsq.assigned_date}`, async () => {
    const todays = await db.daily_side_quests.where("assigned_date").equals(dsq.assigned_date).filter(alive).toArray();
    if (rerollUsed(todays)) throw new Error("Ya cambiaste una misión hoy.");

    const catalog = await availableQuests();
    const current = await db.side_quest_catalog.get(dsq.quest_id);
    const recentRows = await db.daily_side_quests
      .where("assigned_date")
      .between(addDays(dsq.assigned_date, -RECENT_DAYS), dsq.assigned_date, true, true)
      .filter(alive)
      .toArray();
    const excluded = new Set(todays.map((t) => t.quest_id));
    const recent = new Set(recentRows.map((r) => r.quest_id));

    const sameRarity = catalog.filter((q) => !excluded.has(q.id) && (!current || q.rarity === current.rarity));
    const fresh = sameRarity.filter((q) => !recent.has(q.id));
    const replacement =
      pick(fresh) ?? pick(sameRarity) ?? pick(catalog.filter((q) => !excluded.has(q.id)));
    if (!replacement) return null;

    await updateRow("daily_side_quests", dsq.id, { rerolled: true });
    await insertRow("daily_side_quests", {
      quest_id: replacement.id,
      assigned_date: dsq.assigned_date,
      slot: dsq.slot,
      completed: false,
      rerolled: false,
      completed_at: null,
    });
    return replacement;
  });
}

/** Al apagar el gym: cambia las misiones de entreno pendientes de hoy, sin gastar el reroll. */
export function replaceGymQuests(date: ISODate): Promise<void> {
  return serialize(`quests:${date}`, async () => {
    const todays = await db.daily_side_quests.where("assigned_date").equals(date).filter(alive).toArray();
    const all = new Map((await db.side_quest_catalog.toArray()).map((q) => [q.id, q]));
    const catalog = await availableQuests();
    const used = new Set(todays.map((t) => t.quest_id));
    for (const row of visibleQuests(todays)) {
      const current = all.get(row.quest_id);
      if (row.completed || current?.context !== "gym_day") continue;
      const free = catalog.filter((q) => !used.has(q.id));
      const sameAttribute = free.filter((q) => q.attribute === current.attribute);
      const replacement =
        pick(sameAttribute.filter((q) => q.rarity === current.rarity)) ?? pick(sameAttribute) ?? pick(free);
      if (!replacement) continue;
      used.add(replacement.id);
      await db.transaction("rw", [db.daily_side_quests, db.sync_queue], async () => {
        await softDeleteRows("daily_side_quests", [row.id]);
        await insertRow("daily_side_quests", {
          quest_id: replacement.id,
          assigned_date: date,
          slot: row.slot,
          completed: false,
          rerolled: false,
          completed_at: null,
        });
      });
    }
  });
}

/** Completa o desmarca una misión. Devuelve la XP ganada (o negativa si se revierte). */
export function toggleQuest(dailyId: UUID): Promise<number> {
  return serialize(`quest:${dailyId}`, async () => {
    const dsq = await db.daily_side_quests.get(dailyId);
    if (!alive(dsq)) return 0;
    const quest = await db.side_quest_catalog.get(dsq.quest_id);
    if (!quest) return 0;

    let delta: number;
    if (!dsq.completed) {
      const entry = await awardXp({
        attribute: quest.attribute,
        base: quest.xp_reward,
        source_type: "side_quest",
        source_id: dsq.id,
      });
      await updateRow("daily_side_quests", dsq.id, { completed: true, completed_at: nowIso() });
      delta = entry.amount;
    } else {
      delta = -(await revokeXp("side_quest", dsq.id));
      await updateRow("daily_side_quests", dsq.id, { completed: false, completed_at: null });
    }
    await refreshProfile();
    return delta;
  });
}
