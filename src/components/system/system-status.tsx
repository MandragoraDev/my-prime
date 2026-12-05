"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Cloud, HardDrive, RefreshCw, Wifi, type LucideIcon } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { db } from "@/lib/db/dexie";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type Tone = "ok" | "warn" | "idle";

const TONE_DOT: Record<Tone, string> = {
  ok: "bg-buff",
  warn: "bg-xp",
  idle: "bg-hud-dim",
};

/** Diagnóstico de la base local y la conexión (verificación de la Fase 0). */
export function SystemStatus() {
  const online = useOnlineStatus();
  const stats = useLiveQuery(async () => ({
    exercises: await db.exercises.count(),
    quests: await db.side_quest_catalog.count(),
    pending: await db.sync_queue.count(),
  }));

  return (
    <Panel>
      <h2 className="font-mono text-[11px] uppercase tracking-[0.2em] text-hud-dim">Estado del sistema</h2>
      <dl className="mt-3 divide-y divide-hud-border text-sm">
        <StatusRow
          icon={HardDrive}
          label="IndexedDB"
          tone={stats && stats.exercises > 0 ? "ok" : "warn"}
          value={stats ? `${stats.exercises} ejercicios · ${stats.quests} misiones` : "Inicializando…"}
        />
        <StatusRow
          icon={Cloud}
          label="Supabase"
          tone={isSupabaseConfigured ? "ok" : "idle"}
          value={isSupabaseConfigured ? "Configurado" : "Sin configurar · solo local"}
        />
        <StatusRow icon={Wifi} label="Conexión" tone={online ? "ok" : "warn"} value={online ? "En línea" : "Sin conexión"} />
        <StatusRow
          icon={RefreshCw}
          label="Cola de sync"
          tone={stats && stats.pending > 0 ? "warn" : "idle"}
          value={stats ? `${stats.pending} cambios pendientes` : "—"}
        />
      </dl>
    </Panel>
  );
}

function StatusRow({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: Tone }) {
  return (
    <div className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <Icon className="size-4 shrink-0 text-hud-dim" aria-hidden />
      <dt className="text-hud-muted">{label}</dt>
      <dd className="ml-auto flex items-center gap-2 text-right tabular-nums">
        {value}
        <span aria-hidden className={cn("size-1.5 rounded-full", TONE_DOT[tone])} />
      </dd>
    </div>
  );
}
