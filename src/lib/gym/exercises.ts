import { insertRow, softDeleteRow, updateRow, type NewRow, type RowPatch } from "@/lib/db/repo";
import { getSupabase } from "@/lib/supabase/client";
import { newId } from "@/lib/utils";
import type { Exercise, UUID } from "@/types/db";

export type ExerciseDraft = Omit<NewRow<"exercises">, "is_custom">;

export function createExercise(draft: ExerciseDraft): Promise<Exercise> {
  return insertRow("exercises", { ...draft, is_custom: true });
}

export function updateExercise(id: UUID, patch: RowPatch<"exercises">) {
  return updateRow("exercises", id, patch);
}

/** El historial conserva sus series: el ejercicio solo desaparece del catálogo. */
export function deleteExercise(id: UUID) {
  return softDeleteRow("exercises", id);
}

const MAX_SIDE = 640;
export const STORAGE_BUCKET = "exercise-images";
/** Una hora: así una imagen borrada no sobrevive mucho en cachés intermedias (el SW ya la guarda en el móvil). */
export const IMAGE_CACHE_SECONDS = "3600";

/** Reduce la foto a 640 px de lado mayor en JPEG (~30–60 KB). */
export async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo procesar la imagen.");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo comprimir la imagen."))), "image/jpeg", 0.82),
  );
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Sube la imagen a Supabase Storage (`exercise-images/<user_id>/…`) si hay
 * sesión y conexión; si no, la guarda comprimida como data URL para que el
 * ejercicio funcione offline (se sincroniza igual que cualquier otro campo).
 */
export async function storeExerciseImage(file: File): Promise<{ url: string; storage: "supabase" | "local" }> {
  const blob = await compressImage(file);
  const supabase = getSupabase();
  if (supabase && navigator.onLine) {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (userId) {
      const path = `${userId}/${newId()}.jpg`;
      const { error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", cacheControl: IMAGE_CACHE_SECONDS, upsert: false });
      if (!error) {
        return { url: supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl, storage: "supabase" };
      }
      console.warn("[storage] Subida fallida, se guarda en local", error);
    }
  }
  return { url: await blobToDataUrl(blob), storage: "local" };
}
