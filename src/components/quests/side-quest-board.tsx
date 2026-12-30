"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { Check, Dices, ScrollText } from "lucide-react";
import { useEffect } from "react";
import { AttributeBadge, RarityBadge, SectionTitle } from "@/components/ui/badges";
import { toast } from "@/components/ui/toast";
import { useToday } from "@/hooks/use-clock";
import { ATTRIBUTE_META, QUEST_CONTEXT_LABEL, RARITY_META } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { haptic } from "@/lib/feedback";
import { ensureDailyQuests, rerollQuest, rerollUsed, toggleQuest, visibleQuests } from "@/lib/quests/board";
import { cn } from "@/lib/utils";
import type { DailySideQuest, SideQuest } from "@/types/db";

/** Tablón de Side Quests: 3 misiones al día con rareza, XP y un reroll gratuito. */
export function SideQuestBoard() {
  const today = useToday();

  useEffect(() => {
    if (!today) return;
    ensureDailyQuests(today).catch((error: unknown) => console.error("[quests]", error));
  }, [today]);

  const data = useLiveQuery(async () => {
    if (!today) return undefined;
    const rows = await db.daily_side_quests.where("assigned_date").equals(today).filter(alive).toArray();
    const visible = visibleQuests(rows);
    const quests = await db.side_quest_catalog.bulkGet(visible.map((v) => v.quest_id));
    return {
      items: visible.map((daily, i) => ({ daily, quest: quests[i] })).filter((x): x is { daily: DailySideQuest; quest: SideQuest } => !!x.quest),
      rerollUsed: rerollUsed(rows),
    };
  }, [today]);

  const complete = async (daily: DailySideQuest, quest: SideQuest) => {
    try {
      const delta = await toggleQuest(daily.id);
      if (delta > 0) {
        haptic("success");
        toast({ tone: "xp", title: `Misión cumplida: ${quest.title}`, description: `+${delta} XP ${ATTRIBUTE_META[quest.attribute].label}` });
      } else {
        haptic("tap");
      }
    } catch (error) {
      console.error(error);
      toast({ tone: "error", title: "No se pudo actualizar la misión" });
    }
  };

  const reroll = async (daily: DailySideQuest) => {
    try {
      const next = await rerollQuest(daily.id);
      if (next) {
        haptic("tap");
        toast({ title: "Nueva misión", description: next.title });
      }
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo cambiar la misión" });
    }
  };

  return (
    <section>
      <div className="mb-2 flex items-end justify-between gap-2">
        <div>
          <SectionTitle>Side Quests</SectionTitle>
          <p className="text-sm text-hud-muted">Misiones de hoy</p>
        </div>
        {data && (
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] whitespace-nowrap",
              data.rerollUsed ? "border-hud-border text-hud-dim" : "border-hud-accent/40 text-hud-accent",
            )}
          >
            <Dices className="size-3.5" aria-hidden /> {data.rerollUsed ? "Cambio usado" : "Puedes cambiar 1"}
          </span>
        )}
      </div>

      {!data ? (
        <div className="h-40 animate-pulse rounded-xl border border-hud-border bg-hud-panel" />
      ) : data.items.length === 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-hud-border p-5 text-sm text-hud-muted">
          <ScrollText className="size-4" aria-hidden /> Preparando las misiones del día…
        </p>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false} mode="popLayout">
            {data.items.map(({ daily, quest }) => {
              const color = RARITY_META[quest.rarity].color;
              return (
                <motion.li
                  key={daily.id}
                  layout
                  initial={{ opacity: 0, rotateX: -70 }}
                  animate={{ opacity: 1, rotateX: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.35 }}
                  className={cn(
                    "relative overflow-hidden rounded-xl border bg-hud-panel p-3 pl-4",
                    daily.completed ? "border-buff/40" : "border-hud-border",
                  )}
                >
                  <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ backgroundColor: color }} />
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <RarityBadge rarity={quest.rarity} />
                        <AttributeBadge attribute={quest.attribute} />
                        <span className="text-[10px] text-hud-dim">
                          {QUEST_CONTEXT_LABEL[quest.context]}
                        </span>
                      </div>
                      <p className={cn("mt-1.5 font-semibold", daily.completed && "text-hud-muted line-through decoration-hud-dim/60")}>
                        {quest.title}
                      </p>
                      <p className="mt-0.5 text-xs text-hud-muted">{quest.description}</p>
                      <p className="mt-1.5 font-mono text-xs font-semibold text-xp">+{quest.xp_reward} XP</p>
                    </div>
                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void complete(daily, quest)}
                        aria-pressed={daily.completed}
                        aria-label={daily.completed ? `Desmarcar ${quest.title}` : `Completar ${quest.title}`}
                        className={cn(
                          "grid size-10 place-items-center rounded-lg border-2 transition-colors",
                          daily.completed ? "border-buff bg-buff text-hud-bg" : "border-hud-border hover:border-hud-dim",
                        )}
                      >
                        {daily.completed && <Check className="size-5" strokeWidth={3} />}
                      </button>
                      {!data.rerollUsed && !daily.completed && (
                        <button
                          type="button"
                          onClick={() => void reroll(daily)}
                          className="grid size-10 place-items-center rounded-lg text-hud-dim hover:bg-hud-raised hover:text-hud-accent"
                          aria-label={`Cambiar ${quest.title} por otra misión ${RARITY_META[quest.rarity].label.toLowerCase()}`}
                          title="Cambiar esta misión (1 al día)"
                        >
                          <Dices className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </section>
  );
}
