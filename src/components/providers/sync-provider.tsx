"use client";

import { liveQuery } from "dexie";
import { useEffect } from "react";
import { db } from "@/lib/db/dexie";
import { getSupabase } from "@/lib/supabase/client";
import { loadSyncMeta, requestSync } from "@/lib/sync/engine";
import { setSyncState } from "@/lib/sync/status";

const INTERVAL_MS = 5 * 60_000;
const DEBOUNCE_MS = 3_000;

/**
 * Dispara la sincronización: al arrancar, al iniciar sesión, al recuperar la
 * conexión, al volver a la app, cada 5 minutos y 3 s después de cada cambio
 * local (la cola de sync cambia).
 */
export function SyncProvider() {
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setSyncState({ phase: "disabled" });
      return;
    }
    void loadSyncMeta();

    let debounce: ReturnType<typeof setTimeout> | undefined;
    const schedule = (delay = 0) => {
      clearTimeout(debounce);
      debounce = setTimeout(() => void requestSync(), delay);
    };

    // No se llama a Supabase dentro del callback (puede bloquear el cliente de auth): se difiere.
    const { data: auth } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        setSyncState({ phase: "signed_out", userId: null, email: null });
        return;
      }
      setSyncState({ userId: session.user.id, email: session.user.email ?? null });
      if (event === "INITIAL_SESSION" || event === "SIGNED_IN") schedule();
    });

    const onOnline = () => schedule();
    const onOffline = () => setSyncState({ phase: "offline" });
    const onVisible = () => {
      if (document.visibilityState === "visible") schedule();
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") schedule();
    }, INTERVAL_MS);

    let firstEmission = true;
    const queue = liveQuery(() => db.sync_queue.count()).subscribe({
      next: (count) => {
        if (firstEmission) {
          firstEmission = false;
          return;
        }
        if (count > 0) schedule(DEBOUNCE_MS);
      },
      error: (error: unknown) => console.error("[sync] liveQuery", error),
    });

    return () => {
      auth.subscription.unsubscribe();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(interval);
      clearTimeout(debounce);
      queue.unsubscribe();
    };
  }, []);

  return null;
}
