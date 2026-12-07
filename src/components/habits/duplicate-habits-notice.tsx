"use client";

import { Combine } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { toast } from "@/components/ui/toast";
import { mergeHabitGroup } from "@/lib/habits/duplicates";
import type { Habit } from "@/types/db";

/** Aviso de hábitos repetidos con un botón para fusionarlos. */
export function DuplicateHabitsNotice({ groups }: { groups: Habit[][] }) {
  const [busy, setBusy] = useState(false);
  if (groups.length === 0) return null;

  const names = groups.map((g) => `«${g[0].name}» (${g.length})`).join(", ");

  const merge = async () => {
    const ok = await confirmAction({
      title: "Fusionar hábitos repetidos",
      message:
        "Cada grupo queda en un solo hábito con todo su historial. Si dos copias tienen registro el mismo día, se conserva el mejor y la XP no se duplica. Las copias se borran.",
      confirmLabel: "Fusionar",
    });
    if (!ok) return;
    setBusy(true);
    try {
      for (const group of groups) await mergeHabitGroup(group);
      toast({ tone: "success", title: groups.length === 1 ? "Hábito fusionado" : "Hábitos fusionados" });
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo fusionar" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-3 flex items-center gap-3 rounded-lg border border-dashed border-hud-accent/50 bg-hud-accent/5 px-3 py-2.5">
      <Combine className="size-4 shrink-0 text-hud-accent" aria-hidden />
      <p className="min-w-0 flex-1 text-xs text-hud-muted">
        <span className="font-semibold text-hud-text">Hábitos repetidos: </span>
        {names}. Suele pasar al juntar dos dispositivos en la misma cuenta.
      </p>
      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void merge()}>
        Fusionar
      </Button>
    </div>
  );
}
