"use client";

import { useSyncExternalStore } from "react";
import { toLocalISODate } from "@/lib/utils";
import type { ISODate } from "@/types/db";

/*
 * Relojes basados en useSyncExternalStore. En el servidor (prerender) y durante
 * la hidratación devuelven `null`: con Cache Components no se puede leer la hora
 * al renderizar en el servidor, y así el HTML estático nunca queda "congelado".
 */

interface Clock {
  now: number;
  listeners: Set<() => void>;
  timer: ReturnType<typeof setInterval> | null;
  tick: () => void;
  /**
   * Referencias estables: si `subscribe` cambiase en cada render, React se
   * re-suscribiría cada vez, el reloj se reiniciaría y el snapshot nuevo
   * provocaría otro render (bucle infinito, React #185).
   */
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => number;
}

const clocks = new Map<number, Clock>();

function clockFor(intervalMs: number): Clock {
  const existing = clocks.get(intervalMs);
  if (existing) return existing;

  const clock: Clock = {
    now: 0,
    listeners: new Set(),
    timer: null,
    tick: () => {
      clock.now = Date.now();
      clock.listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      clock.listeners.add(listener);
      if (!clock.timer) {
        clock.timer = setInterval(clock.tick, intervalMs);
        // Al volver a la pestaña (p. ej. tras WhatsApp) se refresca al instante.
        document.addEventListener("visibilitychange", clock.tick);
      }
      return () => {
        clock.listeners.delete(listener);
        if (clock.listeners.size === 0 && clock.timer) {
          clearInterval(clock.timer);
          clock.timer = null;
          document.removeEventListener("visibilitychange", clock.tick);
        }
      };
    },
    getSnapshot: () => {
      // Reloj parado (sin suscriptores) o recién creado: el valor guardado puede ser viejo.
      if (!clock.timer || clock.now === 0) clock.now = Date.now();
      return clock.now;
    },
  };
  clocks.set(intervalMs, clock);
  return clock;
}

const serverNull = () => null;

/** Marca de tiempo (ms) que se actualiza cada `intervalMs`. `null` antes de montar. */
export function useNow(intervalMs = 1000): number | null {
  const clock = clockFor(intervalMs);
  return useSyncExternalStore(clock.subscribe, clock.getSnapshot, serverNull);
}

const dayClock = () => clockFor(30_000);
const todaySnapshot = () => toLocalISODate();

/** Día local actual ("YYYY-MM-DD"); cambia solo a medianoche. `null` antes de montar. */
export function useToday(): ISODate | null {
  return useSyncExternalStore(dayClock().subscribe, todaySnapshot, serverNull);
}

/** `true` solo en el cliente tras hidratar (para portales y APIs del navegador). */
const noopSubscribe = () => () => {};
const clientTrue = () => true;
const serverFalse = () => false;

export function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, clientTrue, serverFalse);
}
