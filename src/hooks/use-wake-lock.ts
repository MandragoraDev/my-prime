"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Screen Wake Lock: mantiene la pantalla encendida mientras `enabled`.
 * El sistema libera el bloqueo al ocultar la pestaña, así que se vuelve a pedir
 * al regresar.
 */
export function useWakeLock(enabled: boolean): { supported: boolean; active: boolean } {
  const supported = useSyncExternalStore(
    () => () => {},
    () => "wakeLock" in navigator,
    () => false,
  );
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let disposed = false;

    const request = async () => {
      try {
        const next = await navigator.wakeLock.request("screen");
        if (disposed) {
          void next.release();
          return;
        }
        sentinel = next;
        setActive(true);
        next.addEventListener("release", () => setActive(false));
      } catch {
        setActive(false);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible" && (!sentinel || sentinel.released)) void request();
    };

    void request();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void sentinel?.release();
    };
  }, [enabled]);

  return { supported, active: enabled && active };
}
