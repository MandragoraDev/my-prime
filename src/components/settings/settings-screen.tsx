"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Download, ListChecks, Smartphone, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { PixelHero } from "@/components/rpg/pixel-hero";
import { AccountPanel, wipe } from "@/components/settings/account-panel";
import { PreferencesPanel } from "@/components/settings/preferences-panel";
import { SystemStatus } from "@/components/system/system-status";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { useCharacter, useProfile } from "@/hooks/use-character";
import { db } from "@/lib/db/dexie";
import { updateRow } from "@/lib/db/repo";
import { isStandalone, promptInstall, useCanInstall } from "@/lib/pwa/install";
import { SYNC_TABLES } from "@/lib/sync/engine";
import { toLocalISODate } from "@/lib/utils";
import type { Profile } from "@/types/db";

export function SettingsScreen() {
  return (
    <div className="space-y-4">
      <ProfilePanel />
      <AccountPanel />
      <PreferencesPanel />
      <InstallPanel />
      <DataPanel />
      <SystemStatus />
    </div>
  );
}

function ProfilePanel() {
  const profile = useProfile();
  if (!profile) return <div className="h-40 animate-pulse rounded-xl bg-hud-panel" />;
  // `key`: el formulario se reinicia si el perfil cambia por una sync.
  return <ProfileForm key={`${profile.id}:${profile.username}`} profile={profile} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const [username, setUsername] = useState(profile.username);
  const character = useCharacter();

  const saveName = async () => {
    const next = username.trim();
    if (!next) {
      setUsername(profile.username);
      return;
    }
    if (next === profile.username) return;
    await updateRow("profiles", profile.id, { username: next.slice(0, 40) });
    toast({ tone: "success", title: "Nombre actualizado" });
  };

  return (
    <Panel>
      <Eyebrow>Perfil</Eyebrow>
      <div className="mt-2 flex items-center gap-4">
        <div className="size-20 shrink-0 overflow-hidden rounded-xl border border-hud-border bg-hud-raised">
          {character && (
            <PixelHero
              classId={character.characterClass.id}
              level={character.level.level}
              crop="bust"
              label={`Retrato de ${profile.username}`}
              className="size-20"
            />
          )}
        </div>
        <p className="text-sm text-hud-muted">
          Tu personaje viste según tu clase
          {character && <span className="text-hud-text"> ({character.characterClass.name})</span>} y mejora su equipo en los
          niveles 5 y 10.
        </p>
      </div>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void saveName();
        }}
      >
        <Field label="Nombre del personaje">
          {(id) => (
            <Input
              id={id}
              value={username}
              maxLength={40}
              autoComplete="nickname"
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() => void saveName()}
            />
          )}
        </Field>
      </form>
      <Link
        href="/habitos"
        className="mt-3 flex items-center gap-2 rounded-lg border border-hud-border px-3 py-2.5 text-sm text-hud-muted hover:border-hud-dim hover:text-hud-text"
      >
        <ListChecks className="size-4" aria-hidden /> Gestionar hábitos
      </Link>
    </Panel>
  );
}

const noop = () => () => {};

function InstallPanel() {
  const canInstall = useCanInstall();
  const standalone = useSyncExternalStore(noop, isStandalone, () => true);
  const ios = useSyncExternalStore(noop, () => /iphone|ipad|ipod/i.test(navigator.userAgent), () => false);
  if (standalone) return null;

  return (
    <Panel>
      <Eyebrow>Instalar</Eyebrow>
      <div className="mt-2 flex items-start gap-3">
        <Smartphone className="mt-0.5 size-5 shrink-0 text-hud-accent" aria-hidden />
        <div className="space-y-2 text-sm text-hud-muted">
          <p>Instala Prime en la pantalla de inicio: abre a pantalla completa y funciona sin conexión.</p>
          {canInstall ? (
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                void promptInstall().then((ok) => ok && toast({ tone: "success", title: "Prime instalada" }))
              }
            >
              <Download /> Instalar app
            </Button>
          ) : ios ? (
            <p className="text-xs text-hud-dim">En Safari: botón Compartir → «Añadir a pantalla de inicio».</p>
          ) : (
            <p className="text-xs text-hud-dim">Usa el menú del navegador → «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function DataPanel() {
  const counts = useLiveQuery(async () => ({
    sessions: await db.workout_sessions.filter((s) => !s.deleted_at && !!s.finished_at).count(),
    logs: await db.habit_logs.filter((l) => !l.deleted_at).count(),
    xp: await db.xp_ledger.filter((x) => !x.deleted_at).count(),
  }));

  const exportJson = async () => {
    const tables: Record<string, unknown[]> = {};
    for (const table of SYNC_TABLES) tables[table] = await db.table(table).toArray();
    const payload = { app: "prime", format: 1, exported_at: new Date().toISOString(), tables };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `prime-${toLocalISODate()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Panel>
      <Eyebrow>Datos</Eyebrow>
      <p className="mt-2 text-sm text-hud-muted">
        {counts
          ? `${counts.sessions} entrenos · ${counts.logs} registros de hábitos · ${counts.xp} entradas de XP en este dispositivo.`
          : "Contando…"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => void exportJson()}>
          <Download /> Exportar copia (JSON)
        </Button>
        <Button size="sm" variant="ghost" className="text-debuff" onClick={() => void wipe()}>
          <Trash2 /> Borrar datos locales
        </Button>
      </div>
    </Panel>
  );
}
