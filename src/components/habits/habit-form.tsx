"use client";

import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Field, Input, Segmented, Stepper, Switch, ToggleChip } from "@/components/ui/form";
import { Sheet } from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useGymEnabled } from "@/hooks/use-character";
import { ATTRIBUTES, ATTRIBUTE_META, TIME_OF_DAY_LABEL } from "@/lib/constants";
import { WEEKDAY_SHORT } from "@/lib/dates";
import { createHabit, defaultXpFor, deleteHabit, habitPresets, updateHabit, type HabitDraft } from "@/lib/habits/actions";
import { cn } from "@/lib/utils";
import type { Attribute, FrequencyType, Habit, HabitType, TimeOfDay } from "@/types/db";

const TYPE_OPTIONS: { value: HabitType; label: string }[] = [
  { value: "binary", label: "Sí / No" },
  { value: "quantitative", label: "Meta numérica" },
  { value: "linked", label: "Vinculado" },
];

const FREQ_OPTIONS: { value: FrequencyType; label: string }[] = [
  { value: "daily", label: "Diario" },
  { value: "specific_days", label: "Días fijos" },
  { value: "x_per_week", label: "X por semana" },
];

const TIMES: TimeOfDay[] = ["morning", "afternoon", "night", "any"];

function toDraft(habit: Habit): HabitDraft {
  return {
    name: habit.name,
    type: habit.type,
    linked_event: habit.linked_event,
    target_value: habit.target_value,
    unit: habit.unit,
    quick_increments: habit.quick_increments,
    time_of_day: habit.time_of_day,
    frequency_type: habit.frequency_type,
    frequency_config: habit.frequency_config,
    attribute: habit.attribute,
    xp_reward: habit.xp_reward,
    freezes_per_month: habit.freezes_per_month,
    is_active: habit.is_active,
  };
}

export function HabitFormSheet({ open, onClose, habit }: { open: boolean; onClose: () => void; habit?: Habit }) {
  return (
    <Sheet open={open} onClose={onClose} title={habit ? "Editar hábito" : "Nuevo hábito"}>
      {open && <HabitForm key={habit?.id ?? "new"} habit={habit} onClose={onClose} />}
    </Sheet>
  );
}

function HabitForm({ habit, onClose }: { habit?: Habit; onClose: () => void }) {
  const [draft, setDraft] = useState<HabitDraft>(() =>
    habit ? toDraft(habit) : {
      name: "",
      type: "binary",
      linked_event: null,
      target_value: null,
      unit: null,
      quick_increments: [],
      time_of_day: "morning",
      frequency_type: "daily",
      frequency_config: {},
      attribute: "WIL",
      xp_reward: defaultXpFor("binary"),
      freezes_per_month: 2,
      is_active: true,
    },
  );
  const [increments, setIncrements] = useState(draft.quick_increments.join(", "));
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const set = <K extends keyof HabitDraft>(key: K, value: HabitDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const setType = (type: HabitType) =>
    setDraft((d) => ({
      ...d,
      type,
      xp_reward: defaultXpFor(type),
      linked_event: type === "linked" ? "on_workout_complete" : null,
      target_value: type === "quantitative" ? (d.target_value ?? 10) : null,
      unit: type === "quantitative" ? (d.unit ?? "") : null,
    }));

  const applyPreset = (preset: HabitDraft) => {
    setDraft(preset);
    setIncrements(preset.quick_increments.join(", "));
  };

  const save = async () => {
    const name = draft.name.trim();
    if (!name) {
      toast({ tone: "error", title: "Ponle un nombre al hábito" });
      return;
    }
    if (draft.type === "quantitative" && (!draft.target_value || draft.target_value <= 0)) {
      toast({ tone: "error", title: "Indica una meta mayor que 0" });
      return;
    }
    if (draft.frequency_type === "specific_days" && !(draft.frequency_config.days ?? []).length) {
      toast({ tone: "error", title: "Elige al menos un día" });
      return;
    }
    const quick = increments
      .split(/[,\s]+/)
      .map((v) => Number(v.replace(",", ".")))
      .filter((v) => Number.isFinite(v) && v > 0)
      .slice(0, 4);
    const data: HabitDraft = {
      ...draft,
      name,
      unit: draft.type === "quantitative" ? draft.unit?.trim() || null : null,
      quick_increments: draft.type === "quantitative" ? quick : [],
      frequency_config:
        draft.frequency_type === "specific_days"
          ? { days: draft.frequency_config.days ?? [] }
          : draft.frequency_type === "x_per_week"
            ? { times_per_week: draft.frequency_config.times_per_week ?? 3 }
            : {},
    };
    // Un doble toque no debe crear el hábito dos veces.
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      if (habit) await updateHabit(habit.id, data);
      else await createHabit(data);
      toast({ tone: "success", title: habit ? "Hábito actualizado" : "Hábito creado" });
      onClose();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const gym = useGymEnabled();

  const remove = async () => {
    if (!habit) return;
    const ok = await confirmAction({
      title: "Eliminar hábito",
      message: "Desaparecerá de tus Main Quests. La XP que ya ganaste se conserva.",
      confirmLabel: "Eliminar",
      tone: "danger",
    });
    if (!ok) return;
    await deleteHabit(habit.id);
    toast({ title: "Hábito eliminado" });
    onClose();
  };

  const days = draft.frequency_config.days ?? [];
  // «Vinculado» se completa al entrenar: sin gym solo se ve si el hábito ya era de ese tipo.
  const types = TYPE_OPTIONS.filter((t) => t.value !== "linked" || gym || habit?.type === "linked");

  return (
    <div className="space-y-4">
      {!habit && (
        <div>
          <p className="mb-1.5 text-xs font-medium text-hud-muted">Plantillas rápidas</p>
          <div className="flex flex-wrap gap-1.5">
            {habitPresets(gym).map((preset) => (
              <ToggleChip
                key={preset.name}
                active={draft.name === preset.name}
                onClick={() => applyPreset(preset)}
                color={ATTRIBUTE_META[preset.attribute].color}
              >
                {preset.name}
              </ToggleChip>
            ))}
          </div>
        </div>
      )}

      <Field label="Nombre">
        {(id) => <Input id={id} value={draft.name} onChange={(e) => set("name", e.target.value)} placeholder="Ej. Tomar creatina" />}
      </Field>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Tipo</p>
        <Segmented label="Tipo de hábito" value={draft.type} onChange={setType} options={types} />
        {draft.type === "linked" && (
          <p className="text-xs text-hud-dim">Se completa solo al terminar un entreno de gym.</p>
        )}
      </div>

      {draft.type === "quantitative" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Meta">
            {(id) => (
              <Input
                id={id}
                inputMode="decimal"
                value={draft.target_value ?? ""}
                onChange={(e) => set("target_value", Number(e.target.value.replace(",", ".")) || null)}
              />
            )}
          </Field>
          <Field label="Unidad">
            {(id) => <Input id={id} value={draft.unit ?? ""} onChange={(e) => set("unit", e.target.value)} placeholder="ml, págs, min…" />}
          </Field>
          <Field label="Botones rápidos" hint="Separados por comas (máx. 4)" className="col-span-2">
            {(id) => <Input id={id} value={increments} onChange={(e) => setIncrements(e.target.value)} placeholder="250, 500" />}
          </Field>
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Atributo que sube</p>
        <div className="grid grid-cols-5 gap-1.5">
          {ATTRIBUTES.map((a: Attribute) => (
            <button
              key={a}
              type="button"
              aria-pressed={draft.attribute === a}
              onClick={() => set("attribute", a)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-lg border py-2 text-[10px]",
                draft.attribute === a ? "border-hud-accent/60 bg-hud-accent/10" : "border-hud-border text-hud-muted",
              )}
            >
              <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: ATTRIBUTE_META[a].color }} />
              <span className="font-medium">{ATTRIBUTE_META[a].label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-hud-dim">
          {ATTRIBUTE_META[draft.attribute].label}: {ATTRIBUTE_META[draft.attribute].description} · +{draft.xp_reward} XP
        </p>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-hud-muted">Momento del día</p>
        <Segmented
          label="Momento del día"
          value={draft.time_of_day}
          onChange={(v) => set("time_of_day", v)}
          options={TIMES.map((t) => ({ value: t, label: t === "any" ? "Libre" : TIME_OF_DAY_LABEL[t] }))}
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-hud-muted">Frecuencia</p>
        <Segmented label="Frecuencia" value={draft.frequency_type} onChange={(v) => set("frequency_type", v)} options={FREQ_OPTIONS} />
        {draft.frequency_type === "specific_days" && (
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAY_SHORT.map((label, i) => {
              const day = i + 1;
              const on = days.includes(day);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    set("frequency_config", { days: on ? days.filter((d) => d !== day) : [...days, day].sort((a, b) => a - b) })
                  }
                  className={cn(
                    "h-9 rounded-md border font-mono text-sm",
                    on ? "border-hud-accent/60 bg-hud-accent/15 text-hud-text" : "border-hud-border text-hud-dim",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
        {draft.frequency_type === "x_per_week" && (
          <div className="flex items-center gap-3">
            <Stepper
              label="veces por semana"
              value={draft.frequency_config.times_per_week ?? 3}
              min={1}
              max={7}
              onChange={(v) => set("frequency_config", { times_per_week: v })}
            />
            <span className="text-sm text-hud-muted">veces por semana</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm">Congelaciones al mes</p>
          <p className="text-xs text-hud-dim">Días de descanso que no rompen la racha.</p>
        </div>
        <Stepper label="congelaciones al mes" value={draft.freezes_per_month} min={0} max={8} onChange={(v) => set("freezes_per_month", v)} />
      </div>

      {habit && (
        <Switch
          checked={draft.is_active}
          onChange={(v) => set("is_active", v)}
          label="Activo"
          description="Los hábitos pausados no aparecen en Hoy ni cuentan para el % diario."
        />
      )}

      <div className="flex gap-2 pt-1">
        {habit && (
          <Button variant="danger" size="icon" onClick={remove} aria-label="Eliminar hábito">
            <Trash2 />
          </Button>
        )}
        <Button variant="primary" size="lg" className="flex-1" onClick={() => void save()} disabled={saving}>
          {habit ? "Guardar cambios" : "Crear hábito"}
        </Button>
      </div>
    </div>
  );
}
