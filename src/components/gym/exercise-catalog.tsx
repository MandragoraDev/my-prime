"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { ExerciseDetailSheet } from "@/components/gym/exercise-detail";
import { ExerciseFilters } from "@/components/gym/exercise-filters";
import { ExerciseFormSheet } from "@/components/gym/exercise-form";
import { ExerciseThumb } from "@/components/gym/exercise-thumb";
import { Button } from "@/components/ui/button";
import { useExercises } from "@/hooks/use-gym";
import { EQUIPMENT_LABEL, MUSCLE_GROUP_META } from "@/lib/constants";
import { matchesExercise, type ExerciseFilter } from "@/lib/gym/search";
import type { UUID } from "@/types/db";

/** Catálogo visual: buscador, filtros por zona y alta de ejercicios propios. */
export function ExerciseCatalog() {
  const exercises = useExercises();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ExerciseFilter>("all");
  const [detailId, setDetailId] = useState<UUID | null>(null);
  const [creating, setCreating] = useState(false);

  const results = useMemo(
    () => (exercises ?? []).filter((e) => matchesExercise(e, query, filter)),
    [exercises, query, filter],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-hud-muted">
          {exercises ? `${results.length} de ${exercises.length} ejercicios` : "Cargando…"}
        </p>
        <Button variant="primary" size="sm" onClick={() => setCreating(true)}>
          <Plus /> Nuevo
        </Button>
      </div>

      <ExerciseFilters query={query} onQuery={setQuery} filter={filter} onFilter={setFilter} />

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {results.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              onClick={() => setDetailId(exercise.id)}
              className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-hud-border bg-hud-panel text-left transition-colors hover:border-hud-dim/60"
            >
              <ExerciseThumb src={exercise.image_url} alt="" className="aspect-[4/3] w-full" />
              <span className="flex flex-1 flex-col p-2.5">
                <span className="line-clamp-2 text-sm leading-snug font-medium">{exercise.name}</span>
                <span className="mt-auto pt-1 text-[11px] text-hud-dim">
                  {MUSCLE_GROUP_META[exercise.muscle_group].label} · {EQUIPMENT_LABEL[exercise.equipment_type]}
                </span>
                {exercise.is_custom && (
                  <span className="mt-1 w-fit rounded bg-hud-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-hud-accent">
                    Propio
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {exercises && results.length === 0 && (
        <p className="py-8 text-center text-sm text-hud-muted">No hay ejercicios que coincidan con la búsqueda.</p>
      )}

      <ExerciseDetailSheet exerciseId={detailId} onClose={() => setDetailId(null)} />
      <ExerciseFormSheet open={creating} onClose={() => setCreating(false)} onSaved={(e) => setDetailId(e.id)} />
    </div>
  );
}
