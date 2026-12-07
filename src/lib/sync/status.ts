"use client";

import { useSyncExternalStore } from "react";

/**
 * Estado observable de la sincronización (store mínimo para
 * `useSyncExternalStore`). Lo escribe el motor de sync; lo leen la UI y el
 * proveedor.
 */

export type SyncPhase =
  /** Sin variables de entorno de Supabase: modo solo-local. */
  | "disabled"
  /** Configurado pero sin sesión iniciada. */
  | "signed_out"
  | "idle"
  | "syncing"
  | "offline"
  | "error"
  /** La base local pertenece a otra cuenta: no se sincroniza para no mezclar datos. */
  | "blocked"
  /** Primer enlace con datos aquí y en la cuenta: espera a que el usuario elija combinar o quedarse con los de la cuenta. */
  | "needs_choice";

export interface SyncState {
  phase: SyncPhase;
  userId: string | null;
  email: string | null;
  lastSyncAt: string | null;
  error: string | null;
  /** Filas que el servidor rechazó en el último push (siguen en la cola). */
  rejected: number;
}

const INITIAL: SyncState = {
  phase: "disabled",
  userId: null,
  email: null,
  lastSyncAt: null,
  error: null,
  rejected: 0,
};

let state: SyncState = INITIAL;
const listeners = new Set<() => void>();

export function getSyncState(): SyncState {
  return state;
}

export function setSyncState(patch: Partial<SyncState>): void {
  const next = { ...state, ...patch };
  const changed = (Object.keys(next) as (keyof SyncState)[]).some((k) => next[k] !== state[k]);
  if (!changed) return;
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribe, getSyncState, () => INITIAL);
}
