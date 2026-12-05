"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { db } from "@/lib/db/dexie";
import { haptic } from "@/lib/feedback";
import { ACHIEVEMENT_XP, syncAchievements } from "@/lib/rpg/achievements";

/** Espera a que terminen las escrituras en cadena (p. ej. terminar un entreno). */
const SETTLE_MS = 1500;

/**
 * Comprueba las hazañas cuando cambia algo que puede desbloquearlas (XP,
 * registros de hábitos, pesajes, entrenos, side quests) y anuncia las nuevas.
 */
export function AchievementWatcher() {
  const signature = useLiveQuery(async () => {
    const [xp, logs, weights, sessions, quests] = await Promise.all([
      db.xp_ledger.count(),
      db.habit_logs.orderBy("updated_at").last(),
      db.body_weights.orderBy("updated_at").last(),
      db.workout_sessions.orderBy("updated_at").last(),
      db.daily_side_quests.orderBy("updated_at").last(),
    ]);
    return [xp, logs?.updated_at, weights?.updated_at, sessions?.updated_at, quests?.updated_at].join("|");
  });

  useEffect(() => {
    if (signature === undefined) return;
    const timer = setTimeout(() => {
      void syncAchievements().then((unlocked) => {
        if (unlocked.length === 0) return;
        haptic("levelUp");
        if (unlocked.length > 2) {
          toast({
            tone: "xp",
            title: `${unlocked.length} hazañas desbloqueadas`,
            description: unlocked.map((a) => a.title).join(" · "),
            durationMs: 6000,
          });
          return;
        }
        for (const a of unlocked) {
          toast({
            tone: "xp",
            title: `Hazaña: ${a.title}`,
            description: `${a.description} +${ACHIEVEMENT_XP[a.rarity]} XP`,
            durationMs: 5000,
          });
        }
      });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [signature]);

  return null;
}
