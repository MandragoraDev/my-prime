"use client";

import { useEffect } from "react";
import { toast } from "@/components/ui/toast";
import { captureInstallPrompt } from "@/lib/pwa/install";

/**
 * Registra `/sw.js` (solo en producción: en desarrollo cachearía bundles de
 * HMR). Avisa cuando una versión nueva toma el control de la página.
 */
export function ServiceWorkerRegistrar() {
  useEffect(() => captureInstallPrompt(), []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV !== "production") {
      // Un SW de un `next start` anterior en el mismo origen rompería el modo dev.
      void navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((reg) => void reg.unregister()));
      return;
    }

    const hadController = Boolean(navigator.serviceWorker.controller);
    let registration: ServiceWorkerRegistration | undefined;

    const onControllerChange = () => {
      if (!hadController) return;
      toast({
        title: "Nueva versión de Prime",
        description: "Recarga para usarla.",
        durationMs: 15_000,
        action: { label: "Recargar", onClick: () => window.location.reload() },
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void registration?.update().catch(() => undefined);
    };

    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
      })
      .catch((error: unknown) => console.error("[sw] Registro fallido", error));

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
