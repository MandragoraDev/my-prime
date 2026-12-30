"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Download, ListChecks, MessageCircle, Smartphone, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { PixelHero } from "@/components/rpg/pixel-hero";
import { AccountPanel, wipe } from "@/components/settings/account-panel";
import { PreferencesPanel } from "@/components/settings/preferences-panel";
import { Eyebrow } from "@/components/ui/badges";
import { Button, buttonStyles } from "@/components/ui/button";
import { Field, Input, Switch } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { Signature } from "@/components/ui/signature";
import { toast } from "@/components/ui/toast";
import { useCharacter, useProfile } from "@/hooks/use-character";
import { db } from "@/lib/db/dexie";
import { exportLocalData } from "@/lib/db/export";
import { updateRow } from "@/lib/db/repo";
import { feedbackEnabled, feedbackUrl } from "@/lib/feedback-link";
import { setGymEnabled } from "@/lib/gym/preference";
import { isStandalone, promptInstall, useCanInstall } from "@/lib/pwa/install";
import type { Profile } from "@/types/db";

export function SettingsScreen() {
  return (
    <div className="space-y-4">
      <ProfilePanel />
      <AccountPanel />
      <PreferencesPanel />
      <InstallPanel />
      <DataPanel />
      {feedbackEnabled && <FeedbackPanel />}
      <Signature />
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
          niveles 5, 10 y 20.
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
      <div className="mt-4">
        <Switch
          checked={profile.gym_enabled !== false}
          onChange={(checked) => void setGymEnabled(checked)}
          label="Usar el gym"
          description="Apagado, Prime queda solo para hábitos. Tus rutinas y entrenos no se borran."
        />
      </div>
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

function FeedbackPanel() {
  const url = useSyncExternalStore(noop, feedbackUrl, () => undefined);
  return (
    <Panel>
      <Eyebrow>Comentarios</Eyebrow>
      <h2 className="font-semibold">¿Algo falla o tienes una idea?</h2>
      <p className="mt-1 text-sm text-hud-muted">
        Cuéntamelo por WhatsApp. El mensaje se abre empezado y tú decides si lo envías; también puedes adjuntar una captura.
      </p>
      <a href={url} target="_blank" rel="noopener noreferrer" className={buttonStyles("secondary", "md", "mt-3 w-full")}>
        <MessageCircle aria-hidden /> Enviar comentario
      </a>
    </Panel>
  );
}

function DataPanel() {
  const counts = useLiveQuery(async () => ({
    sessions: await db.workout_sessions.filter((s) => !s.deleted_at && !!s.finished_at).count(),
    logs: await db.habit_logs.filter((l) => !l.deleted_at).count(),
    xp: await db.xp_ledger.filter((x) => !x.deleted_at).count(),
  }));

  return (
    <Panel>
      <Eyebrow>Datos</Eyebrow>
      <p className="mt-2 text-sm text-hud-muted">
        {counts
          ? `${counts.sessions} entrenos · ${counts.logs} registros de hábitos · ${counts.xp} registros de XP en este dispositivo.`
          : "Contando…"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => void exportLocalData()}>
          <Download /> Exportar copia (JSON)
        </Button>
        <Button size="sm" variant="ghost" className="text-debuff" onClick={() => void wipe()}>
          <Trash2 /> Borrar datos locales
        </Button>
      </div>
    </Panel>
  );
}
