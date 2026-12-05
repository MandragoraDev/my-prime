"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { useCallback } from "react";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { db } from "@/lib/db/dexie";
import { haptic } from "@/lib/feedback";
import { getActiveSession, startWorkout } from "@/lib/gym/workout";
import type { Exercise, UUID } from "@/types/db";

/** Catálogo vivo (sin borrados), ordenado por nombre. */
export function useExercises(): Exercise[] | undefined {
  return useLiveQuery(async () => {
    const rows = await db.exercises.filter((e) => !e.deleted_at).toArray();
    return rows.sort((a, b) => a.name.localeCompare(b.name, "es"));
  });
}

/** Inicia (o retoma) un entreno y navega a la pantalla de entreno activo. */
export function useStartWorkout() {
  const router = useRouter();
  return useCallback(
    async (templateId: UUID | null) => {
      try {
        const active = await getActiveSession();
        if (active && active.template_id !== templateId) {
          const resume = await confirmAction({
            title: "Ya hay un entreno en curso",
            message: `«${active.name}» sigue abierto. Termínalo o cancélalo antes de empezar otro.`,
            confirmLabel: "Ir al entreno",
          });
          if (!resume) return;
        }
        await startWorkout(templateId);
        haptic("tap");
        router.push("/entreno");
      } catch (error) {
        console.error(error);
        toast({ tone: "error", title: "No se pudo iniciar el entreno" });
      }
    },
    [router],
  );
}
