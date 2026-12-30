"use client";

import { Download, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Panel } from "@/components/ui/panel";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { exportLocalData } from "@/lib/db/export";
import { deleteAccount } from "@/lib/sync/delete-account";
import { useSyncState } from "@/lib/sync/status";

const CONFIRM_WORD = "BORRAR";

export function DeleteAccountScreen() {
  const { email } = useSyncState();
  const online = useOnlineStatus();
  const [password, setPassword] = useState("");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!email) {
    return (
      <div className="space-y-4 text-sm text-hud-muted">
        <p>Para borrar una cuenta, primero entra con ella en Ajustes.</p>
        <p>Si usas Prime sin cuenta, tus datos solo están en este dispositivo: bórralos en Ajustes → Datos.</p>
        <ButtonLink href="/ajustes" className="w-full">
          Ir a Ajustes
        </ButtonLink>
      </div>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo borrar la cuenta.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <p className="text-sm text-hud-muted">
        Se borra para siempre la cuenta <span className="break-all text-hud-text">{email}</span>, en la nube y en este
        dispositivo:
      </p>
      <Panel>
        <ul className="list-disc space-y-1.5 pl-4 text-sm text-hud-muted">
          <li>Entrenos, rutinas y ejercicios propios</li>
          <li>Hábitos, rachas y XP</li>
          <li>Peso y diario</li>
          <li>Tus imágenes y tu acceso</li>
        </ul>
      </Panel>
      <p className="text-xs text-hud-dim">
        Si usas Prime en otro dispositivo, lo guardado allí se queda en él: bórralo desde Ajustes → Datos.
      </p>
      <Button className="w-full" onClick={() => void exportLocalData()}>
        <Download /> Guardar antes una copia
      </Button>
      <Field label="Tu contraseña">
        {(id) => (
          <Input
            id={id}
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        )}
      </Field>
      <Field label={`Escribe ${CONFIRM_WORD} para confirmar`}>
        {(id) => (
          <Input
            id={id}
            autoComplete="off"
            autoCapitalize="characters"
            required
            value={word}
            onChange={(e) => setWord(e.target.value)}
          />
        )}
      </Field>
      {!online && (
        <p role="status" className="text-xs text-xp">
          Sin conexión: para borrar la cuenta hace falta internet.
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-debuff">
          {error}
        </p>
      )}
      <Button
        type="submit"
        variant="danger"
        className="w-full"
        disabled={busy || !online || !password || word.trim().toUpperCase() !== CONFIRM_WORD}
      >
        <Trash2 /> {busy ? "Borrando…" : "Borrar mi cuenta para siempre"}
      </Button>
      <ButtonLink href="/ajustes" variant="ghost" className="w-full">
        Cancelar
      </ButtonLink>
    </form>
  );
}
