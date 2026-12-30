"use client";

import { useState, type FormEvent } from "react";
import { RecoverForm } from "@/components/account/recover-form";
import { Button } from "@/components/ui/button";
import { confirmAction } from "@/components/ui/confirm";
import { Field, Input, PasswordInput, Segmented } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { signIn, signUp } from "@/lib/sync/auth";

export type AuthMode = "signin" | "signup";

/** Entrar, crear cuenta y recuperar la contraseña (Ajustes y bienvenida). */
export function AuthForm({ initialMode = "signin", onSignedIn }: { initialMode?: AuthMode; onSignedIn?: (created?: boolean) => void }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [recovering, setRecovering] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const online = useOnlineStatus();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (mode === "signup") {
      // El alta no se confirma por correo: un email mal escrito dejaría la cuenta sin recuperación.
      const ok = await confirmAction({
        title: "¿Tu email está bien escrito?",
        message: `Tu cuenta será ${email.trim()}. Lo necesitas para entrar y para recuperar tu contraseña.`,
        confirmLabel: "Sí, crear cuenta",
        cancelLabel: "Corregir",
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === "signin") {
        await signIn(email, password);
        toast({ tone: "success", title: "Sesión iniciada", description: "Sincronizando tus datos…" });
        onSignedIn?.();
      } else {
        const needsConfirmation = await signUp(email, password);
        if (needsConfirmation) {
          setNotice("Te enviamos un email de confirmación. Ábrelo y después inicia sesión aquí.");
          setMode("signin");
        } else {
          toast({ tone: "success", title: "Cuenta creada" });
          onSignedIn?.(true);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  };

  if (recovering) {
    return <RecoverForm initialEmail={email} onCancel={() => setRecovering(false)} onSignedIn={onSignedIn} />;
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3">
      <Segmented<AuthMode>
        label="Modo"
        value={mode}
        onChange={(next) => {
          setMode(next);
          setError(null);
        }}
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
          <PasswordInput
            id={id}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      {!online && (
        <p role="status" className="text-xs text-xp">
          Sin conexión: para entrar o crear la cuenta hace falta internet.
        </p>
      )}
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
      <Button type="submit" variant="primary" className="w-full" disabled={busy || !online}>
        {busy ? "Un momento…" : mode === "signin" ? "Entrar" : "Crear cuenta"}
      </Button>
      {mode === "signin" && (
        <Button variant="ghost" className="w-full" onClick={() => setRecovering(true)}>
          Olvidé mi contraseña
        </Button>
      )}
    </form>
  );
}
