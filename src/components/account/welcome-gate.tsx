"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AuthForm, type AuthMode } from "@/components/account/auth-form";
import { SetupGuide } from "@/components/account/setup-guide";
import { PixelHero } from "@/components/rpg/pixel-hero";
import { Button } from "@/components/ui/button";
import { Signature } from "@/components/ui/signature";
import { Ornament } from "@/components/ui/ornament";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { ACCOUNT_DELETED_FLAG, dismissWelcome, welcomeStage } from "@/lib/welcome";

/** Bienvenida y primeros pasos, sobre las pestañas. Decide solo con datos locales: funciona sin conexión. */
export function WelcomeGate() {
  const stage = useLiveQuery(() => (isSupabaseConfigured ? welcomeStage() : null), [], null);
  if (!stage) return null;
  return <Overlay>{stage === "welcome" ? <Welcome /> : <SetupGuide />}</Overlay>;
}

function Overlay({ children }: { children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);

  // Lo de debajo no se puede enfocar ni desplazar mientras se ve la bienvenida.
  useEffect(() => {
    const behind = [...document.querySelectorAll<HTMLElement>("main, nav")];
    const overflow = document.body.style.overflow;
    behind.forEach((el) => (el.inert = true));
    document.body.style.overflow = "hidden";
    panel.current?.focus({ preventScroll: true });
    return () => {
      behind.forEach((el) => (el.inert = false));
      document.body.style.overflow = overflow;
    };
  }, []);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      tabIndex={-1}
      className="fixed inset-0 z-[45] overflow-y-auto bg-hud-bg outline-none"
    >
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        {children}
      </div>
    </div>
  );
}

function Welcome() {
  const [mode, setMode] = useState<AuthMode | null>(null);
  const [deleted] = useState(() => sessionStorage.getItem(ACCOUNT_DELETED_FLAG) !== null);

  /** Quien ya tenía cuenta va directo a Hoy; quien empieza, a los primeros pasos. */
  const close = (setup: boolean) => {
    sessionStorage.removeItem(ACCOUNT_DELETED_FLAG);
    void dismissWelcome({ setup });
  };

  return (
    <>
      {mode ? (
        <>
          <button
            type="button"
            onClick={() => setMode(null)}
            className="mb-4 -ml-2 inline-flex h-10 items-center gap-2 self-start rounded-lg px-2 text-sm text-hud-muted hover:text-hud-text"
          >
            <ArrowLeft className="size-4" aria-hidden /> Volver
          </button>
          <h1 id="welcome-title" className="font-display text-2xl font-semibold tracking-wide">
            Tu cuenta
          </h1>
          <Ornament className="mt-1 mb-5" />
          <AuthForm initialMode={mode} onSignedIn={(created) => close(created === true)} />
        </>
      ) : (
        <>
          {deleted && (
            <p role="status" className="rounded-lg border border-buff/40 bg-buff/10 p-3 text-center text-sm">
              Tu cuenta y tus datos se borraron.
            </p>
          )}
          <div className="my-auto flex flex-col items-center py-6 text-center">
            <PixelHero classId="paladin" level={5} label="Personaje de Prime" className="h-[170px] w-[120px]" />
            <h1 id="welcome-title" className="mt-3 font-display text-4xl font-semibold tracking-[0.12em]">
              Prime
            </h1>
            <Ornament align="center" className="mt-2 mb-4" />
            <p className="text-hud-muted">Entrena, cumple tus hábitos y mira cómo tu personaje sube de nivel.</p>
          </div>
          <div className="space-y-2.5">
            <Button size="lg" variant="primary" className="w-full" onClick={() => setMode("signup")}>
              Crear cuenta
            </Button>
            <Button size="lg" className="w-full" onClick={() => setMode("signin")}>
              Entrar
            </Button>
            <Button variant="ghost" className="w-full" onClick={() => close(true)}>
              Probar sin cuenta
            </Button>
          </div>
        </>
      )}
      <div className="mt-3 space-y-3 text-center text-xs text-hud-dim">
        {!mode && <p>Sin cuenta, todo queda solo en este dispositivo. Puedes crearla después en Ajustes.</p>}
        <Link href="/privacidad" className="inline-block py-1 text-hud-accent underline underline-offset-4">
          Qué guarda Prime y quién puede verlo
        </Link>
        {!mode && <Signature />}
      </div>
    </>
  );
}
