"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useToday } from "@/hooks/use-clock";
import { db } from "@/lib/db/dexie";
import { loadGymEnabled } from "@/lib/gym/enabled";
import { computeCharacter, type CharacterState } from "@/lib/rpg/character";
import { loadCharacterInput } from "@/lib/rpg/xp";
import type { Profile } from "@/types/db";

/** Estado RPG en vivo (niveles, clase, buffs). Se recalcula con cada cambio en IndexedDB. */
export function useCharacter(): CharacterState | undefined {
  const today = useToday();
  return useLiveQuery(async () => (today ? computeCharacter(await loadCharacterInput()) : undefined), [today]);
}

/** ¿Mostrar el gym? `true` mientras carga. */
export function useGymEnabled(): boolean {
  return useLiveQuery(loadGymEnabled) ?? true;
}

export function useProfile(): Profile | undefined {
  return useLiveQuery(() => db.profiles.filter((p) => !p.deleted_at).first());
}
