"use client";

import { Search } from "lucide-react";
import { Input, ToggleChip } from "@/components/ui/form";
import { BODY_REGION_LABEL, type BodyRegion } from "@/lib/constants";
import type { ExerciseFilter } from "@/lib/gym/search";

const FILTERS: { value: ExerciseFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  ...(Object.keys(BODY_REGION_LABEL) as BodyRegion[]).map((r) => ({ value: r, label: BODY_REGION_LABEL[r] })),
  { value: "custom", label: "Propios" },
];

export function ExerciseFilters({
  query,
  onQuery,
  filter,
  onFilter,
}: {
  query: string;
  onQuery: (q: string) => void;
  filter: ExerciseFilter;
  onFilter: (f: ExerciseFilter) => void;
}) {
  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-hud-dim" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Buscar por nombre o músculo"
          aria-label="Buscar ejercicio"
          className="pl-9"
        />
      </div>
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
        {FILTERS.map((f) => (
          <ToggleChip key={f.value} active={filter === f.value} onClick={() => onFilter(f.value)}>
            {f.label}
          </ToggleChip>
        ))}
      </div>
    </div>
  );
}
