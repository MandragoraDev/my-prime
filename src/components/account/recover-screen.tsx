"use client";

import { useState, useSyncExternalStore } from "react";
import { RecoverForm } from "@/components/account/recover-form";
import { dismissWelcome } from "@/lib/welcome";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token_hash") ?? "";
const serverNull = () => null;

/** Destino del enlace del correo: `/recuperar#token_hash=…`. Sin token, empieza pidiendo el email. */
export function RecoverScreen() {
  const token = useSyncExternalStore(subscribe, readToken, serverNull);
  const [askAgain, setAskAgain] = useState(false);
  if (token === null) return <div className="h-60 animate-pulse rounded-xl bg-hud-panel" />;

  if (!token || askAgain) {
    return (
      <RecoverForm
        key="code"
        onSignedIn={() => void dismissWelcome({ setup: false }).then(() => window.location.replace("/"))}
      />
    );
  }
  return <RecoverForm key={token} tokenHash={token} onAskAgain={() => setAskAgain(true)} />;
}
