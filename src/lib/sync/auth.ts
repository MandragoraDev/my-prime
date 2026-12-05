"use client";

import { getSupabase } from "@/lib/supabase/client";
import { requestSync } from "@/lib/sync/engine";
import { setSyncState } from "@/lib/sync/status";

/*
 * Autenticación con email + contraseña. La sesión se guarda en localStorage
 * (ver `getSupabase`), así que la app sigue funcionando offline con la sesión
 * ya iniciada.
 */

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase no está configurado (faltan las variables NEXT_PUBLIC_SUPABASE_*).");
  return supabase;
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email o contraseña incorrectos.",
  email_not_confirmed: "Confirma tu email antes de entrar (revisa tu bandeja de entrada).",
  user_already_exists: "Ya existe una cuenta con ese email.",
  weak_password: "La contraseña es demasiado débil (mínimo 6 caracteres).",
  over_email_send_rate_limit: "Demasiados intentos. Espera un momento.",
  over_request_rate_limit: "Demasiados intentos. Espera un momento.",
};

function friendly(error: { code?: string; message: string }): Error {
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
