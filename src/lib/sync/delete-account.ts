import type { SupabaseClient } from "@supabase/supabase-js";
import { STORAGE_BUCKET } from "@/lib/gym/exercises";
import { AUTH_STORAGE_KEY, createTemporaryClient, getSupabase } from "@/lib/supabase/client";
import { friendly } from "@/lib/sync/auth";
import { resetLocalDatabase } from "@/lib/sync/engine";
import { ACCOUNT_DELETED_FLAG } from "@/lib/welcome";

const PAGE = 100;

/** Borra los archivos del usuario. RLS solo le deja ver y borrar los de su carpeta. */
async function removeImages(supabase: SupabaseClient, userId: string): Promise<void> {
  const bucket = supabase.storage.from(STORAGE_BUCKET);
  for (;;) {
    const { data, error } = await bucket.list(userId, { limit: PAGE });
    if (error) throw new Error("No se pudieron borrar tus imágenes. No se borró la cuenta; inténtalo de nuevo.");
    if (data.length === 0) return;
    const { data: removed, error: removeError } = await bucket.remove(data.map((file) => `${userId}/${file.name}`));
    if (removeError || removed.length === 0) {
      throw new Error("No se pudieron borrar tus imágenes. No se borró la cuenta; inténtalo de nuevo.");
    }
  }
}

/**
 * Borra la cuenta en el servidor y todo lo guardado en este dispositivo.
 *
 * La contraseña abre una sesión nueva en un cliente aparte: la función
 * `delete_own_account` (supabase/schema.sql) exige una contraseña reciente y
 * solo borra a quien la llama, así que no hace falta ninguna clave secreta.
 */
export async function deleteAccount(email: string, password: string): Promise<void> {
  const supabase = createTemporaryClient();
  if (!supabase) throw new Error("Supabase no está configurado.");

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error.code === "invalid_credentials" ? new Error("La contraseña no es correcta.") : friendly(error);

  // Una sync en curso (u otro dispositivo) puede subir una imagen justo entonces: se reintenta.
  for (let attempt = 1; ; attempt++) {
    await removeImages(supabase, data.user.id);
    const { error: deleteError } = await supabase.rpc("delete_own_account");
    if (!deleteError) break;
    if (deleteError.message === "images_pending" && attempt < 3) continue;
    console.error("[cuenta] No se pudo borrar", deleteError);
    throw new Error("No se pudo borrar la cuenta. Comprueba tu conexión e inténtalo de nuevo.");
  }

  // La cuenta ya no existe: limpiar este dispositivo aunque algo falle por el camino.
  await getSupabase()?.auth.signOut({ scope: "local" }).catch(() => undefined);
  localStorage.removeItem(AUTH_STORAGE_KEY);
  sessionStorage.setItem(ACCOUNT_DELETED_FLAG, "1");
  if ("caches" in window) await caches.delete("prime-images").catch(() => false);
  await resetLocalDatabase("/");
}
