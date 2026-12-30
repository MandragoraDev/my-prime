import { db } from "@/lib/db/dexie";
import { alive, updateRow } from "@/lib/db/repo";
import { serialize } from "@/lib/lock";
import { replaceGymQuests } from "@/lib/quests/board";
import { toLocalISODate } from "@/lib/utils";

/**
 * Enciende o apaga el gym en toda la app. No borra nada: rutinas, entrenos y
 * récords siguen guardados. Los hábitos vinculados al entreno se pausan, porque
 * sin gym no se podrían completar, y vuelven al encenderlo.
 */
export function setGymEnabled(enabled: boolean): Promise<void> {
  return serialize("gym-enabled", async () => {
    // En una transacción: la primera sync puede estar cambiando el perfil local por el de la cuenta.
    await db.transaction("rw", [db.profiles, db.habits, db.sync_queue], async () => {
      const profile = await db.profiles.filter(alive).first();
      if (!profile || (profile.gym_enabled !== false) === enabled) return;
      await updateRow("profiles", profile.id, { gym_enabled: enabled });
      const linked = await db.habits.filter((h) => alive(h) && h.type === "linked" && h.is_active !== enabled).toArray();
      for (const habit of linked) await updateRow("habits", habit.id, { is_active: enabled });
    });
    if (!enabled) await replaceGymQuests(toLocalISODate());
  });
}
