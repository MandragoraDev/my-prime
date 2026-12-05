"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Disc3 } from "lucide-react";
import { useState } from "react";
import { Field, Input, Segmented, ToggleChip } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { db } from "@/lib/db/dexie";
import { formatWeight, parseDecimal } from "@/lib/format";
import {
  ALL_PLATES,
  BAR_OPTIONS,
  PLATE_SETTINGS_KEY,
  parsePlateSettings,
  platesFor,
  savePlateSettings,
  type PlateLoad,
  type PlateSettings,
} from "@/lib/gym/plates";
import { cn } from "@/lib/utils";

function usePlateSettings(): PlateSettings {
  const entry = useLiveQuery(() => db.meta.get(PLATE_SETTINGS_KEY), []);
  return parsePlateSettings(entry?.value);
}

/** Altura relativa de cada disco (los grandes, más altos). */
const PLATE_HEIGHT: Record<number, string> = {
  25: "h-9",
  20: "h-9",
  15: "h-8",
  10: "h-7",
  5: "h-6",
  2.5: "h-5",
  1.25: "h-[1.125rem]",
  0.5: "h-4",
};

function PlateStack({ load, size = "md" }: { load: PlateLoad; size?: "sm" | "md" }) {
  if (load.perSide.length === 0) return <span className="text-xs text-hud-dim">Solo la barra</span>;
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Por lado: ${load.perSide.map(formatWeight).join(" + ")} kg`}>
      {load.perSide.map((plate, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "grid min-w-6 place-items-center rounded-[3px] border border-hud-dim/50 bg-hud-raised px-1 font-mono leading-none tabular-nums",
            size === "sm" ? "text-[10px]" : "text-xs",
            size === "sm" ? "h-6" : (PLATE_HEIGHT[plate] ?? "h-5"),
          )}
        >
          {formatWeight(plate)}
        </span>
      ))}
    </span>
  );
}

/** Línea bajo la meta de un ejercicio con barra: discos por lado para el peso objetivo. */
export function PlateHint({ weight }: { weight: number | null }) {
  const settings = usePlateSettings();
  const [open, setOpen] = useState(false);
  const load = weight !== null && weight > 0 ? platesFor(weight, settings) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1.5 flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs text-hud-muted hover:bg-hud-raised"
      >
        <Disc3 className="size-3.5 shrink-0 text-hud-dim" aria-hidden />
        {load ? (
          <>
            <span className="shrink-0">Por lado</span>
            <PlateStack load={load} size="sm" />
            {!load.exact && <span className="text-hud-dim">≈ {formatWeight(load.achieved)} kg</span>}
          </>
        ) : (
          <span>Calculadora de discos</span>
        )}
      </button>
      <PlateSheet open={open} onClose={() => setOpen(false)} initialWeight={weight} />
    </>
  );
}

export function PlateSheet({ open, onClose, initialWeight }: { open: boolean; onClose: () => void; initialWeight: number | null }) {
  return (
    <Sheet open={open} onClose={onClose} title="Calculadora de discos" description="Discos para cada lado de la barra.">
      {open && <PlateCalculator initialWeight={initialWeight} />}
    </Sheet>
  );
}

function PlateCalculator({ initialWeight }: { initialWeight: number | null }) {
  const settings = usePlateSettings();
  const [input, setInput] = useState(initialWeight ? formatWeight(initialWeight) : "");
  const total = parseDecimal(input);
  const load = total !== null ? platesFor(total, settings) : null;

  const togglePlate = (plate: number) => {
    const has = settings.plates.includes(plate);
    const plates = has ? settings.plates.filter((p) => p !== plate) : [...settings.plates, plate];
    if (plates.length === 0) return;
    void savePlateSettings({ ...settings, plates });
  };

  return (
    <div className="space-y-4">
      <Field label="Peso total (kg)">
        {(id) => (
          <Input id={id} inputMode="decimal" value={input} onChange={(e) => setInput(e.target.value)} placeholder="82,5" />
        )}
      </Field>

      <div className="min-h-24 rounded-xl border border-hud-border bg-hud-bg/50 p-3">
        {total === null ? (
          <p className="text-sm text-hud-dim">Escribe un peso.</p>
        ) : !load ? (
          <p className="text-sm text-hud-muted">Es menos que la barra ({formatWeight(settings.bar)} kg).</p>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1">
              <span aria-hidden className="h-2 w-6 rounded-l-sm bg-hud-dim/60" />
              <PlateStack load={load} />
              <span aria-hidden className="h-1.5 flex-1 rounded-r-sm bg-hud-dim/40" />
            </div>
            <p className="text-sm">
              {load.perSide.length === 0 ? (
                "Solo la barra."
              ) : (
                <>
                  <span className="font-mono tabular-nums">{load.perSide.map(formatWeight).join(" + ")}</span> kg por lado
                </>
              )}
            </p>
            {!load.exact && (
              <p className="text-xs text-hud-dim">
                No sale exacto con tus discos: lo más cercano por debajo es {formatWeight(load.achieved)} kg.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Barra</p>
        <Segmented
          label="Peso de la barra"
          value={String(settings.bar)}
          onChange={(v) => void savePlateSettings({ ...settings, bar: Number(v) })}
          options={BAR_OPTIONS.map((b) => ({ value: String(b), label: b === 0 ? "Sin barra" : `${b} kg` }))}
        />
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Discos de tu gimnasio</p>
        <div className="flex flex-wrap gap-1.5">
          {ALL_PLATES.map((plate) => (
            <ToggleChip key={plate} active={settings.plates.includes(plate)} onClick={() => togglePlate(plate)}>
              {formatWeight(plate)}
            </ToggleChip>
          ))}
        </div>
        <p className="text-[11px] text-hud-dim">Se guarda en este dispositivo.</p>
      </div>
    </div>
  );
}
