"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { PasswordRecovery, requestPasswordReset, signIn } from "@/lib/sync/auth";

type Step = "email" | "password" | "done";

/**
 * Contraseña olvidada. Dentro de la app se escribe el código del correo, sin
 * salir de la PWA; con `tokenHash` (enlace abierto en el navegador) solo se pide
 * la contraseña nueva, y el token se gasta al enviar, no al abrir la página:
 * algunos correos abren los enlaces por su cuenta para analizarlos.
 */
export function RecoverForm({
  tokenHash,
  initialEmail = "",
  onCancel,
  onSignedIn,
  onAskAgain,
}: {
  tokenHash?: string;
  initialEmail?: string;
  onCancel?: () => void;
  onSignedIn?: () => void;
  /** Con enlace: volver a pedir el correo si ya caducó. */
  onAskAgain?: () => void;
}) {
  const [step, setStep] = useState<Step>(tokenHash ? "password" : "email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recovery = useRef<PasswordRecovery | null>(null);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      await requestPasswordReset(email);
      recovery.current = null;
      setCode("");
      setStep("password");
    });

  const change = () =>
    run(async () => {
      if (password !== repeat) throw new Error("Las dos contraseñas no coinciden.");
      recovery.current ??= new PasswordRecovery();
      await recovery.current.complete(tokenHash ? { tokenHash } : { email, code }, password);
      if (tokenHash) {
        setStep("done");
        return;
      }
      try {
        await signIn(email, password);
        toast({ tone: "success", title: "Contraseña cambiada", description: "Ya entraste con la nueva." });
        onSignedIn?.();
      } catch {
        setStep("done");
      }
    });

  if (step === "done") {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm text-buff">
          Contraseña cambiada.
        </p>
        <p className="text-sm text-hud-muted">
          Abre Prime y entra con la contraseña nueva. Si la tienes instalada en el móvil, ábrela desde su icono.
        </p>
        {onCancel ? (
          <Button variant="primary" className="w-full" onClick={onCancel}>
            Entrar
          </Button>
        ) : (
          <ButtonLink href="/ajustes" variant="primary" className="w-full">
            Entrar en este navegador
          </ButtonLink>
        )}
      </div>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void (step === "email" ? send() : change());
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      {step === "email" ? (
        <>
          <p className="text-sm text-hud-muted">Te enviaremos un código para elegir una contraseña nueva.</p>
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
        </>
      ) : (
        <>
          {!tokenHash && (
            <>
              <p role="status" className="text-sm text-hud-muted">
                Si <span className="break-all text-hud-text">{email.trim()}</span> tiene una cuenta, te enviamos un código.
                Puede tardar un par de minutos; mira también en spam.
              </p>
              <Field label="Código del correo">
                {(id) => (
                  <Input
                    id={id}
                    className="text-center font-mono text-lg tracking-[0.3em]"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6,10}"
                    title="Solo los números del código"
                    maxLength={10}
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  />
                )}
              </Field>
            </>
          )}
          <Field label="Contraseña nueva" hint="Mínimo 6 caracteres.">
            {(id) => (
              <Input
                id={id}
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          <Field label="Repítela">
            {(id) => (
              <Input
                id={id}
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
              />
            )}
          </Field>
        </>
      )}
      {error && (
        <p role="alert" className="text-xs text-debuff">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" className="w-full" disabled={busy}>
        {busy ? "Un momento…" : step === "email" ? "Enviar código" : "Cambiar contraseña"}
      </Button>
      {step === "password" && !tokenHash && (
        <>
          <Button variant="ghost" className="w-full" disabled={busy} onClick={() => void send()}>
            Enviar otro código
          </Button>
          <p className="rounded-lg border border-hud-border bg-hud-bg p-3 text-xs text-hud-dim">
            ¿Abriste el enlace del correo? También sirve: cambias la contraseña en el navegador y luego entras en la app
            con la nueva.
          </p>
        </>
      )}
      {onAskAgain && (
        <Button variant="ghost" className="w-full" onClick={onAskAgain}>
          ¿El enlace ya no funciona? Pide otro
        </Button>
      )}
      {onCancel && (
        <Button variant="ghost" className="w-full" onClick={onCancel}>
          Volver
        </Button>
      )}
    </form>
  );
}
