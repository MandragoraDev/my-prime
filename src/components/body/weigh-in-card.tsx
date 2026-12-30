"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, Weight } from "lucide-react";
import { useState, type FormEvent } from "react";
import { weightSavedMessage } from "@/components/body/weight-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { useGymEnabled } from "@/hooks/use-character";
import { useToday } from "@/hooks/use-clock";
import { listBodyWeights, saveBodyWeight, weighInDue } from "@/lib/body/weight";
import { formatNumber, parseDecimal } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Pesaje del lunes en "Hoy": una línea que se abre al tocarla. Desaparece al registrarlo; el resto de días, en Progreso. */
export function WeighInCard() {
  const today = useToday();
  const gym = useGymEnabled();
  const entries = useLiveQuery(listBodyWeights, []);
  const [kg, setKg] = useState("");
  const [open, setOpen] = useState(false);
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
    <section className="rounded-xl border border-hud-border bg-hud-panel">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-2.5 rounded-xl px-3.5 text-left text-sm"
      >
        <Weight className="size-4.5 shrink-0 text-hud-accent" aria-hidden />
        <span className="min-w-0 flex-1 font-medium">{first ? "Registra tu peso" : "Pesaje del lunes"}</span>
        <span className="text-xs text-hud-accent">Anotar</span>
        <ChevronDown className={cn("size-4 shrink-0 text-hud-dim transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <form onSubmit={(e) => void submit(e)} className="px-3.5 pb-3.5">
          <p className="mb-3 text-xs text-hud-dim">
            {first
              ? `Una vez por semana, los lunes. Sirve para seguir tu evolución${gym ? " y calcular tu fuerza relativa" : ""}.`
              : `La semana pasada: ${formatNumber(last.weight_kg, 1)} kg. Mejor en ayunas.`}
          </p>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                autoFocus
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
          </div>
        </form>
      )}
    </section>
  );
}
