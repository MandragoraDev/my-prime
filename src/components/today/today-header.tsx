"use client";

import { SyncIndicator } from "@/components/sync/sync-indicator";
import { Ornament } from "@/components/ui/ornament";
import { useToday } from "@/hooks/use-clock";
import { formatDayLong } from "@/lib/dates";

/** Cabecera de "Hoy": la fecha se calcula en el cliente (zona horaria del usuario). */
export function TodayHeader() {
  const today = useToday();
  const label = today ? formatDayLong(today) : " ";

  return (
    <header className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="font-display text-xs font-semibold tracking-wider text-hud-muted">{label}</p>
        <h1 className="font-display text-2xl font-semibold tracking-wide">Hoy</h1>
        <Ornament className="mt-1" />
      </div>
      <SyncIndicator />
    </header>
  );
}
