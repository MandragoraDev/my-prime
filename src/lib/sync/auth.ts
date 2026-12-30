"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AUTH_STORAGE_KEY, createTemporaryClient, getSupabase } from "@/lib/supabase/client";
import { requestSync } from "@/lib/sync/engine";
import { setSyncState } from "@/lib/sync/status";

/*
 * Autenticación con email + contraseña. La sesión se guarda en localStorage
 * (ver `getSupabase`), así que la app sigue funcionando offline con la sesión
 * ya iniciada.
 */

const NOT_CONFIGURED = "Supabase no está configurado (faltan las variables NEXT_PUBLIC_SUPABASE_*).";

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error(NOT_CONFIGURED);
  return supabase;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Confirma tu email antes de entrar (revisa tu bandeja de entrada).",
  user_already_exists: "Ya existe una cuenta con ese email.",
  weak_password: "La contraseña es demasiado débil (mínimo 6 caracteres).",
  over_email_send_rate_limit: "Demasiados intentos. Espera un momento.",
  over_request_rate_limit: "Demasiados intentos. Espera un momento.",
  otp_expired: "El código o el enlace no es correcto o ya caducó. Pide otro.",
  same_password: "Esa ya es tu contraseña. Elige una distinta.",
};

function isOffline(error: { name?: string; status?: number }): boolean {
  return !navigator.onLine || (error.name === "AuthRetryableFetchError" && !error.status);
}

export function friendly(error: { code?: string; message: string; name?: string; status?: number }): Error {
  if (isOffline(error)) return new Error("No hay conexión. Conéctate a internet e inténtalo de nuevo.");
  return new Error((error.code && MESSAGES[error.code]) || error.message);
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw friendly(error);
  void requestSync();
}

/** Devuelve `true` si la cuenta queda pendiente de confirmar por email. */
export async function signUp(email: string, password: string, username?: string): Promise<boolean> {
  const { data, error } = await client().auth.signUp({
    email: email.trim(),
    password,
    options: { data: username ? { username } : undefined },
  });
  if (error) throw friendly(error);
  if (data.session) {
    void requestSync();
    return false;
  }
  return true;
}

/** Cierra la sesión. Los datos locales se conservan. */
export async function signOut(): Promise<void> {
  const { error } = await client().auth.signOut({ scope: "local" });
  if (error) throw friendly(error);
  setSyncState({ phase: "signed_out", userId: null, email: null, error: null, rejected: 0 });
}

/** ¿Hay una sesión guardada en este dispositivo? No usa la red. */
export function hasStoredSession(): boolean {
  return localStorage.getItem(AUTH_STORAGE_KEY) !== null;
}

// ---------------------------------------------------------------------------
// Contraseña olvidada
// ---------------------------------------------------------------------------

/**
 * Pide el correo de recuperación. No revela si el email tiene cuenta: Supabase
 * responde igual cuando no existe, pero algunos errores (límite de envíos por
 * usuario, fallo del servidor de correo) solo ocurren si existe, así que no se
 * muestran.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const { error } = await client().auth.resetPasswordForEmail(email.trim());
  if (!error) return;
  if (isOffline(error) || error.code === "over_request_rate_limit" || error.code === "validation_failed") {
    throw friendly(error);
  }
  console.warn("[auth] Recuperación de contraseña", error.code);
}

/** Prueba de que el correo es suyo: el código escrito a mano o el token del enlace. */
export type RecoveryProof = { email: string; code: string } | { tokenHash: string };

/**
 * Cambio de contraseña en dos pasos con un cliente aparte. El código sirve una
 * sola vez: si la contraseña nueva se rechaza, se puede reintentar sin pedir otro.
 */
export class PasswordRecovery {
  private readonly supabase: SupabaseClient;
  private verified = false;

  constructor() {
    const supabase = createTemporaryClient();
    if (!supabase) throw new Error(NOT_CONFIGURED);
    this.supabase = supabase;
  }

  async complete(proof: RecoveryProof, password: string): Promise<void> {
    if (!this.verified) {
      const { error } = await this.supabase.auth.verifyOtp(
        "tokenHash" in proof
          ? { token_hash: proof.tokenHash, type: "recovery" }
          : { email: proof.email.trim(), token: proof.code.trim(), type: "recovery" },
      );
      if (error) throw friendly(error);
      this.verified = true;
    }
    const { error } = await this.supabase.auth.updateUser({ password });
    if (error) throw friendly(error);
    await this.supabase.auth.signOut({ scope: "local" });
  }
}
