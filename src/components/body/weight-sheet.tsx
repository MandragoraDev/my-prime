"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Field, Input } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { deleteBodyWeight, listBodyWeights, saveBodyWeight } from "@/lib/body/weight";
import { formatDayMonthYear } from "@/lib/dates";
import { formatNumber, parseDecimal } from "@/lib/format";
import type { BodyWeight, ISODate } from "@/types/db";

/** Mensaje tras guardar: el peso y la diferencia con el pesaje anterior. */
export function weightSavedMessage(saved: BodyWeight, entries: BodyWeight[]): string {
  const previous = [...entries].reverse().find((e) => e.measured_on < saved.measured_on);
  if (!previous) return `${formatNumber(saved.weight_kg, 1)} kg`;
  const diff = saved.weight_kg - previous.weight_kg;
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "±";
  return `${formatNumber(saved.weight_kg, 1)} kg (${sign}${formatNumber(Math.abs(diff), 1)} kg desde el ${formatDayMonthYear(previous.measured_on)})`;
}

/** Registrar o corregir un pesaje y gestionar los anteriores. */
export function WeightSheet({ open, onClose, today }: { open: boolean; onClose: () => void; today: ISODate }) {
  return (
    <Sheet open={open} onClose={onClose} title="Peso corporal" description="Mejor siempre en las mismas condiciones: en ayunas y después del baño.">
      {open && <WeightForm today={today} onDone={onClose} />}
    </Sheet>
  );
}

function WeightForm({ today, onDone }: { today: ISODate; onDone: () => void }) {
  const entries = useLiveQuery(listBodyWeights, []);
  const [date, setDate] = useState<ISODate>(today);
  const [kg, setKg] = useState("");
  const [busy, setBusy] = useState(false);
  const existing = entries?.find((e) => e.measured_on === date);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = parseDecimal(kg);
    if (value === null) return;
    setBusy(true);
    try {
      const saved = await saveBodyWeight(date, value);
      toast({ tone: "success", title: "Peso registrado", description: weightSavedMessage(saved, entries ?? []) });
      onDone();
    } catch (error) {
      toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo guardar" });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (entry: BodyWeight) => {
    const ok = await confirmAction({
      title: "Borrar pesaje",
      message: `Se borrará el pesaje del ${formatDayMonthYear(entry.measured_on)} (${formatNumber(entry.weight_kg, 1)} kg).`,
      confirmLabel: "Borrar",
      tone: "danger",
    });
    if (ok) await deleteBodyWeight(entry.id);
  };

  const recent = [...(entries ?? [])].reverse().slice(0, 8);

  return (
    <div className="space-y-5">
      <form onSubmit={(e) => void submit(e)} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso (kg)">
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                autoFocus
                required
                value={kg}
                onChange={(e) => setKg(e.target.value)}
                placeholder={existing ? formatNumber(existing.weight_kg, 1) : recent[0] ? formatNumber(recent[0].weight_kg, 1) : "75,5"}
              />
            )}
          </Field>
          <Field label="Fecha">
            {(id) => <Input id={id} type="date" required max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />}
          </Field>
        </div>
        {existing && (
          <p className="text-xs text-hud-dim">
            Ese día ya tiene un pesaje ({formatNumber(existing.weight_kg, 1)} kg): se corregirá.
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" disabled={busy || parseDecimal(kg) === null}>
          Guardar peso
        </Button>
      </form>

      {recent.length > 0 && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-hud-muted">Últimos pesajes</p>
          <ul className="divide-y divide-hud-border rounded-lg border border-hud-border">
            {recent.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                <span className="flex-1 text-hud-muted">{formatDayMonthYear(entry.measured_on)}</span>
                <span className="font-mono tabular-nums">{formatNumber(entry.weight_kg, 1)} kg</span>
                <Button size="icon-sm" variant="ghost" onClick={() => void remove(entry)} aria-label={`Borrar el pesaje del ${formatDayMonthYear(entry.measured_on)}`}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
