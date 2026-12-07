"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Cloud, Combine, CloudDownload, LogOut, RefreshCw, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Eyebrow } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Field, Input, Segmented } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toast";
import { useNow } from "@/hooks/use-clock";
import { db } from "@/lib/db/dexie";
import { signIn, signOut, signUp } from "@/lib/sync/auth";
import { approveMerge, requestSync, resetLocalDatabase } from "@/lib/sync/engine";
import { useSyncState, type SyncPhase } from "@/lib/sync/status";
import { cn } from "@/lib/utils";

const PHASE_LABEL: Record<SyncPhase, string> = {
  disabled: "Solo local",
  signed_out: "Sin sesión",
  idle: "Sincronizado",
  syncing: "Sincronizando…",
  offline: "Sin conexión",
  error: "Error",
  blocked: "Bloqueada",
  needs_choice: "Pendiente de elegir",
};

function timeAgo(iso: string | null, now: number | null): string {
  if (!iso) return "nunca";
  if (now === null) return "—";
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return "hace un momento";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
}

/** Cuenta de Supabase y estado de la sincronización. */
export function AccountPanel() {
  const sync = useSyncState();
  const pending = useLiveQuery(() => db.sync_queue.count(), [], 0);
  const now = useNow(30_000);

  return (
    <Panel>
      <Eyebrow>Cuenta y sincronización</Eyebrow>
      {sync.phase === "disabled" ? (
        <div className="mt-2 space-y-2 text-sm text-hud-muted">
          <p>
            Prime funciona en <span className="text-hud-text">modo solo-local</span>: todo se guarda en este dispositivo.
          </p>
          <p className="text-xs text-hud-dim">
            Para tener copia en la nube y usar varios dispositivos, crea un proyecto en Supabase, ejecuta{" "}
            <code className="font-mono">supabase/schema.sql</code> y <code className="font-mono">seed.sql</code>, y define{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> y{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.
          </p>
        </div>
      ) : sync.phase === "signed_out" || !sync.userId ? (
        <AuthForm />
      ) : (
        <div className="mt-2 space-y-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-hud-raised text-hud-accent">
              <Cloud className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{sync.email ?? "Sesión iniciada"}</p>
              <p className="text-xs text-hud-muted">
                <span
                  className={cn(
                    "font-medium",
                    sync.phase === "idle" && "text-buff",
                    (sync.phase === "error" || sync.phase === "blocked") && "text-debuff",
                    (sync.phase === "offline" || sync.phase === "needs_choice") && "text-xp",
                  )}
                >
                  {PHASE_LABEL[sync.phase]}
                </span>{" "}
                · última sync {timeAgo(sync.lastSyncAt, now)} · {pending} pendientes
              </p>
            </div>
          </div>

          {sync.phase === "needs_choice" && <MergeChoice pending={pending} />}

          {sync.error && (
            <p role="alert" className="rounded-lg border border-debuff/40 bg-debuff/10 p-2.5 text-xs text-hud-text">
              {sync.error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => void requestSync()} disabled={sync.phase === "syncing" || sync.phase === "blocked" || sync.phase === "needs_choice"}>
              <RefreshCw className={cn(sync.phase === "syncing" && "animate-spin")} /> Sincronizar ahora
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void logout(pending)}>
              <LogOut /> Cerrar sesión
            </Button>
            {sync.phase === "blocked" && (
              <Button size="sm" variant="danger" onClick={() => void wipe()}>
                <Trash2 /> Borrar datos locales
              </Button>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}

/**
 * Primer enlace con datos aquí y en la cuenta: combinar sumaría lo de los dos
 * (y repetiría lo creado en ambos); usar la cuenta descarta lo de este dispositivo.
 */
function MergeChoice({ pending }: { pending: number }) {
  const [busy, setBusy] = useState(false);

  const merge = async () => {
    setBusy(true);
    try {
      await approveMerge();
    } finally {
      setBusy(false);
    }
  };

  const keepAccountData = async () => {
    const ok = await confirmAction({
      title: "Usar solo los datos de la cuenta",
      message: `Se borrará lo guardado en este dispositivo (${pending} cambios sin subir) y se descargará tu cuenta. Si quieres conservarlo, exporta antes una copia en JSON más abajo.`,
      confirmLabel: "Borrar y descargar",
      tone: "danger",
    });
    if (ok) await resetLocalDatabase();
  };

  return (
    <div role="alert" className="space-y-2.5 rounded-lg border border-xp/40 bg-xp/10 p-3">
      <p className="text-sm font-medium">Este dispositivo y tu cuenta ya tienen datos</p>
      <p className="text-xs text-hud-muted">
        <span className="text-hud-text">Usar los de la cuenta</span> descarga tu cuenta y descarta lo de aquí: lo normal
        al estrenar un segundo dispositivo. <span className="text-hud-text">Combinar</span> suma lo de los dos; lo que
        creaste en ambos (un mismo hábito, una rutina) aparecerá repetido, aunque los hábitos se pueden fusionar después
        desde Hoy.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" disabled={busy} onClick={() => void keepAccountData()}>
          <CloudDownload /> Usar los de la cuenta
        </Button>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void merge()}>
          <Combine /> Combinar ambos
        </Button>
      </div>
    </div>
  );
}

async function logout(pending: number) {
  const ok = await confirmAction({
    title: "Cerrar sesión",
    message:
      pending > 0
        ? `Hay ${pending} cambios sin subir. Se quedarán en este dispositivo y se subirán cuando vuelvas a entrar con la misma cuenta.`
        : "Tus datos se quedan en este dispositivo. La sincronización se pausa hasta que vuelvas a entrar.",
    confirmLabel: "Cerrar sesión",
  });
  if (!ok) return;
  try {
    await signOut();
    toast({ title: "Sesión cerrada" });
  } catch (error) {
    toast({ tone: "error", title: error instanceof Error ? error.message : "No se pudo cerrar la sesión" });
  }
}

export async function wipe() {
  const ok = await confirmAction({
    title: "Borrar datos locales",
    message: "Se eliminará todo lo guardado en este dispositivo, incluidos los cambios que no se hayan subido. No se puede deshacer.",
    confirmLabel: "Borrar todo",
    tone: "danger",
  });
  if (ok) await resetLocalDatabase();
}

type Mode = "signin" | "signup";

function AuthForm() {
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        toast({ tone: "success", title: "Sesión iniciada", description: "Sincronizando tus datos…" });
      } else {
        const needsConfirmation = await signUp(email, password);
        if (needsConfirmation) {
          setNotice("Te enviamos un email de confirmación. Ábrelo y después inicia sesión aquí.");
          setMode("signin");
        } else {
          toast({ tone: "success", title: "Cuenta creada", description: "Sincronizando tus datos…" });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="mt-2 space-y-3">
      <p className="text-sm text-hud-muted">
        Inicia sesión para guardar una copia en la nube y usar Prime en varios dispositivos. Lo que ya registraste se sube
        automáticamente.
      </p>
      <Segmented<Mode>
        label="Modo"
        value={mode}
        onChange={setMode}
        options={[
          { value: "signin", label: "Entrar" },
          { value: "signup", label: "Crear cuenta" },
        ]}
      />
      <Field label="Email">
        {(id) => (
          <Input
            id={id}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
      </Field>
      <Field label="Contraseña" hint={mode === "signup" ? "Mínimo 6 caracteres." : undefined}>
        {(id) => (
          <Input
            id={id}
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      {error && (
        <p role="alert" className="text-xs text-debuff">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-xs text-buff">
          {notice}
        </p>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>
        {busy ? "Un momento…" : mode === "signin" ? "Entrar" : "Crear cuenta"}
      </Button>
    </form>
  );
}
