"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Cloud, CloudAlert, CloudOff, CloudUpload, HardDrive, RefreshCw, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db/dexie";
import { useSyncState, type SyncPhase } from "@/lib/sync/status";
import { cn } from "@/lib/utils";

const PHASE: Record<SyncPhase, { icon: LucideIcon; label: string; tone: string }> = {
  disabled: { icon: HardDrive, label: "Solo local", tone: "text-hud-dim" },
  signed_out: { icon: CloudOff, label: "Sin cuenta: datos solo en este dispositivo", tone: "text-hud-dim" },
  idle: { icon: Cloud, label: "Sincronizado", tone: "text-hud-muted" },
  syncing: { icon: RefreshCw, label: "Sincronizando…", tone: "text-hud-accent" },
  offline: { icon: CloudOff, label: "Sin conexión: los cambios se guardan en local", tone: "text-xp" },
  error: { icon: CloudAlert, label: "Error de sincronización", tone: "text-debuff" },
  blocked: { icon: CloudAlert, label: "Sincronización bloqueada", tone: "text-debuff" },
  needs_choice: { icon: CloudAlert, label: "Elige cómo unir tus datos con la cuenta", tone: "text-xp" },
};

/** Icono compacto del estado de sync; lleva a Ajustes. */
export function SyncIndicator({ className }: { className?: string }) {
  const { phase } = useSyncState();
  const pending = useLiveQuery(() => db.sync_queue.count(), [], 0);
  const meta = PHASE[phase];
  const Icon = phase === "idle" && pending > 0 ? CloudUpload : meta.icon;
  const label = phase === "idle" && pending > 0 ? `${pending} cambios por subir` : meta.label;

  return (
    <Link
      href="/ajustes"
      aria-label={`${label}. Abrir ajustes`}
      title={label}
      className={cn("relative grid size-9 place-items-center rounded-lg hover:bg-hud-raised", meta.tone, className)}
    >
      <Icon className={cn("size-[18px]", phase === "syncing" && "animate-spin [animation-duration:1.6s]")} aria-hidden />
      {pending > 0 && phase !== "disabled" && (
        <span aria-hidden className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-xp" />
      )}
    </Link>
  );
}
