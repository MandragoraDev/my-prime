import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Referencias literales a process.env para que Next las incruste en el bundle del cliente.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Sin variables de entorno la app funciona en modo solo-local (IndexedDB). */
export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Clave de localStorage donde vive la sesión. */
export const AUTH_STORAGE_KEY = "prime-auth";

let client: SupabaseClient | null = null;

/**
 * Cliente de navegador (singleton). La sesión se guarda en localStorage, lo que
 * encaja con una PWA de un solo usuario: todos los datos se leen de IndexedDB y
 * Supabase solo se usa como respaldo/sync.
 *
 * TODO(Fase 4): tipar con `supabase gen types typescript` → `SupabaseClient<Database>`.
 */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_STORAGE_KEY },
  });
  return client;
}

/**
 * Cliente aparte, con la sesión solo en memoria. Para cambiar la contraseña o
 * borrar la cuenta sin tocar la sesión de la app ni disparar la sincronización
 * (el enlace del correo puede abrirse en un navegador que no es la PWA).
 */
export function createTemporaryClient(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: `${AUTH_STORAGE_KEY}-temporary`,
    },
  });
}
