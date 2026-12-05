"use client";

import { Check } from "lucide-react";
import { useMemo, useState } from "react";
import { ExerciseFilters } from "@/components/gym/exercise-filters";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useExercises } from "@/hooks/use-gym";
import { EQUIPMENT_LABEL, MUSCLE_GROUP_META } from "@/lib/constants";
import { matchesExercise, type ExerciseFilter } from "@/lib/gym/search";
import { cn } from "@/lib/utils";
import type { UUID } from "@/types/db";

/** Selector múltiple de ejercicios (rutinas y entreno activo). */
export function ExercisePicker({
  open,
  onClose,
  onConfirm,
  excludeIds = [],
  title = "Añadir ejercicios",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: (ids: UUID[]) => void | Promise<void>;
  excludeIds?: UUID[];
  title?: string;
}) {
  const exercises = useExercises();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExerciseFilter>("all");
  const [selected, setSelected] = useState<UUID[]>([]);

  const excluded = useMemo(() => new Set(excludeIds), [excludeIds]);
  const results = useMemo(
    () => (exercises ?? []).filter((e) => !excluded.has(e.id) && matchesExercise(e, query, filter)),
    [exercises, excluded, query, filter],
  );

  const close = () => {
    setSelected([]);
    setQuery("");
    onClose();
  };

  const toggle = (id: UUID) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      className="sm:max-w-xl"
      footer={
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          disabled={selected.length === 0}
          onClick={async () => {
            await onConfirm(selected);
            close();
          }}
        >
          {selected.length === 0 ? "Elige ejercicios" : `Añadir ${selected.length} ${selected.length === 1 ? "ejercicio" : "ejercicios"}`}
        </Button>
      }
    >
      <div className="sticky top-0 z-10 -mx-5 bg-hud-panel px-5 pb-3">
        <ExerciseFilters query={query} onQuery={setQuery} filter={filter} onFilter={setFilter} />
      </div>
      <ul className="space-y-1.5">
        {results.map((exercise) => {
          const index = selected.indexOf(exercise.id);
          const active = index >= 0;
          return (
            <li key={exercise.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => toggle(exercise.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border p-2 text-left transition-colors",
                  active ? "border-hud-accent/60 bg-hud-accent/5" : "border-transparent hover:bg-hud-raised",
                )}
              >
                <ExerciseThumb src={exercise.image_url} alt="" className="size-12 shrink-0 rounded-md" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{exercise.name}</span>
                  <span className="block text-xs text-hud-dim">
                    {MUSCLE_GROUP_META[exercise.muscle_group].label} · {EQUIPMENT_LABEL[exercise.equipment_type]}
                  </span>
                </span>
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-semibold",
                    active ? "border-hud-accent bg-hud-accent text-hud-bg" : "border-hud-border",
                  )}
                  aria-hidden
                >
                  {active ? index + 1 : <Check className="size-3 opacity-0" />}
                </span>
              </button>
            </li>
          );
        })}
        {exercises && results.length === 0 && (
          <li className="py-6 text-center text-sm text-hud-muted">Sin resultados. Crea el ejercicio desde el catálogo.</li>
        )}
      </ul>
    </Sheet>
  );
}
