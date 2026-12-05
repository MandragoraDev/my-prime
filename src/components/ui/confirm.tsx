"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

interface ConfirmRequest {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  resolve: (ok: boolean) => void;
}

let current: ConfirmRequest | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Pide confirmación con una hoja modal. Resuelve `true` si el usuario acepta. */
export function confirmAction(options: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  current?.resolve(false);
  return new Promise((resolve) => {
    current = { ...options, resolve };
    emit();
  });
}

function settle(ok: boolean) {
  const request = current;
  current = null;
  emit();
  request?.resolve(ok);
}

/** Monta una vez en el layout raíz. */
export function ConfirmHost() {
  const request = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );

  return (
    <Sheet
      open={request !== null}
      onClose={() => settle(false)}
      title={request?.title ?? ""}
      footer={
        <div className="flex gap-2">
          <Button className="flex-1" onClick={() => settle(false)}>
            {request?.cancelLabel ?? "Cancelar"}
          </Button>
          <Button
            className="flex-1"
            variant={request?.tone === "danger" ? "danger" : "primary"}
            onClick={() => settle(true)}
          >
            {request?.confirmLabel ?? "Aceptar"}
          </Button>
        </div>
      }
    >
      {request?.message && <p className="text-sm text-hud-muted">{request.message}</p>}
    </Sheet>
  );
}
