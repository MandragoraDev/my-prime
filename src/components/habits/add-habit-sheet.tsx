"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { HabitFormSheet } from "@/components/habits/habit-form";
import { HabitPresetPicker, toggleName } from "@/components/habits/habit-preset-picker";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useGymEnabled } from "@/hooks/use-character";
import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";
import { habitPresets, createHabit } from "@/lib/habits/actions";

/** Añadir hábitos: elegir de la lista con un toque o crear uno propio con el formulario. */
export function AddHabitSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [custom, setCustom] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const existing = useLiveQuery(async () => (await db.habits.filter(alive).toArray()).map((h) => h.name), []);

  const gym = useGymEnabled();
  const presets = habitPresets(gym).filter((p) => existing && !existing.includes(p.name));
  const chosen = presets.filter((p) => picked.includes(p.name));

  const close = () => {
    setPicked([]);
    onClose();
  };

  const add = async () => {
    // Un doble toque no debe crear los hábitos dos veces.
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      for (const preset of chosen) await createHabit(preset);
      toast({ tone: "success", title: chosen.length === 1 ? `${chosen[0].name} añadido` : `${chosen.length} hábitos añadidos` });
      close();
    } catch (error) {
      console.error("[habits]", error);
      toast({ tone: "error", title: "No se pudieron añadir los hábitos" });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={close}
        title="Añadir hábitos"
        description="Elige uno o varios. Después puedes cambiar la meta o los días."
        footer={
          <Button variant="primary" size="lg" className="w-full" disabled={busy || chosen.length === 0} onClick={() => void add()}>
            {chosen.length > 1 ? `Añadir ${chosen.length} hábitos` : "Añadir"}
          </Button>
        }
      >
        <div className="space-y-3">
          <Button
            className="w-full"
            onClick={() => {
              close();
              setCustom(true);
            }}
          >
            <PencilLine /> Crear uno propio
          </Button>
          <HabitPresetPicker presets={presets} picked={picked} onToggle={(name) => setPicked(toggleName(name))} />
        </div>
      </Sheet>
      <HabitFormSheet open={custom} onClose={() => setCustom(false)} />
    </>
  );
}
