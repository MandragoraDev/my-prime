"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Weight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { weightSavedMessage } from "@/components/body/weight-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { useToday } from "@/hooks/use-clock";
import { listBodyWeights, saveBodyWeight, weighInDue } from "@/lib/body/weight";
import { formatNumber, parseDecimal } from "@/lib/format";

/** Pesaje del lunes en "Hoy". Desaparece al registrarlo; el resto de días, en Progreso. */
export function WeighInCard() {
  const today = useToday();
  const entries = useLiveQuery(listBodyWeights, []);
  const [kg, setKg] = useState("");
  const [busy, setBusy] = useState(false);

  if (!today || !entries || !weighInDue(entries, today)) return null;
  const last = entries[entries.length - 1];
  const first = entries.length === 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = parseDecimal(kg);
    if (value === null) return;
    setBusy(true);
    try {
      const saved = await saveBodyWeight(today, value);
      toast({ tone: "success", title: "Peso registrado", description: weightSavedMessage(saved, entries) });
      setKg("");
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo guardar" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-xl border border-hud-border bg-hud-panel p-3.5" aria-labelledby="weigh-in-title">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-hud-raised text-hud-accent">
          <Weight className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p id="weigh-in-title" className="font-medium">
            {first ? "Registra tu peso" : "Pesaje del lunes"}
          </p>
          <p className="text-xs text-hud-dim">
            {first
              ? "Una vez por semana, los lunes. Sirve para seguir tu evolución y calcular tu fuerza relativa."
              : `La semana pasada: ${formatNumber(last.weight_kg, 1)} kg. Mejor en ayunas.`}
          </p>
        </div>
      </div>
      <form onSubmit={(e) => void submit(e)} className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Input
            inputMode="decimal"
            aria-label="Peso en kg"
            placeholder={last ? formatNumber(last.weight_kg, 1) : "75,5"}
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            className="pr-9"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-hud-dim">kg</span>
        </div>
        <Button type="submit" variant="primary" disabled={busy || parseDecimal(kg) === null}>
          Guardar
        </Button>
      </form>
    </section>
  );
}
