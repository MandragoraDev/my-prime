import { db } from "@/lib/db/dexie";
import { alive } from "@/lib/db/repo";

/** ¿Usa el gym? Sí, salvo que lo haya apagado. Funciona dentro de `useLiveQuery`. */
export async function loadGymEnabled(): Promise<boolean> {
  return (await db.profiles.filter(alive).first())?.gym_enabled !== false;
}
