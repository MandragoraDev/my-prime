import { ATTRIBUTES } from "@/lib/constants";
import type { Attribute } from "@/types/db";

export interface CharacterClass {
  id: string;
  name: string;
  /** Especialización o rol, estilo WoW. */
  role: string;
  description: string;
  /** Atributos que la definen (vacío para las clases especiales). */
  attributes: Attribute[];
}

type PairKey = `${Attribute}+${Attribute}`;

const PAIR_CLASSES: Record<PairKey, Omit<CharacterClass, "attributes">> = {} as Record<
  PairKey,
  Omit<CharacterClass, "attributes">
>;

function pair(a: Attribute, b: Attribute, cls: Omit<CharacterClass, "attributes">) {
  PAIR_CLASSES[pairKey(a, b)] = cls;
}

function pairKey(a: Attribute, b: Attribute): PairKey {
  const [x, y] = [a, b].sort((p, q) => ATTRIBUTES.indexOf(p) - ATTRIBUTES.indexOf(q));
  return `${x}+${y}`;
}

// Las 10 combinaciones posibles de los 2 atributos dominantes (spec §4.C.3).
pair("STR", "STA", {
  id: "protection_warrior",
  name: "Guerrero Protección",
  role: "Tanque",
  description: "Fuerza bruta respaldada por un aguante a prueba de todo.",
});
pair("STR", "AGI", {
  id: "fury_warrior",
  name: "Guerrero Furia",
  role: "DPS cuerpo a cuerpo",
  description: "Potencia y velocidad: entrenas duro y te mueves sin parar.",
});
pair("INT", "WIL", {
  id: "arcane_mage",
  name: "Mago Arcano",
  role: "DPS a distancia",
  description: "Mente afilada y disciplina férrea para dominar el conocimiento.",
});
pair("STA", "WIL", {
  id: "paladin",
  name: "Paladín",
  role: "Sanador",
  description: "Constancia inquebrantable y un cuerpo bien cuidado.",
});
pair("AGI", "INT", {
  id: "strategist_rogue",
  name: "Pícaro Estratega",
  role: "DPS de precisión",
  description: "Ágil de cuerpo y de mente: siempre un paso por delante.",
});
pair("STR", "INT", {
  id: "death_knight",
  name: "Caballero de la Muerte",
  role: "Battlemage",
  description: "Hierro y estudio: la fuerza guiada por el intelecto.",
});
pair("STR", "WIL", {
  id: "arms_warrior",
  name: "Guerrero Armas",
  role: "Maestro de armas",
  description: "Fuerza forjada con disciplina, serie tras serie.",
});
pair("AGI", "STA", {
  id: "beast_hunter",
  name: "Cazador de Bestias",
  role: "Explorador",
  description: "Movimiento constante y resistencia para recorrer cualquier camino.",
});
pair("AGI", "WIL", {
  id: "windwalker_monk",
  name: "Monje Viajero del Viento",
  role: "Asceta",
  description: "Cuerpo en movimiento y mente en calma.",
});
pair("INT", "STA", {
  id: "restoration_shaman",
  name: "Chamán Restauración",
  role: "Sanador",
  description: "Sabiduría y cuidado del cuerpo: equilibrio entre mente y salud.",
});

export const NOVICE_CLASS: CharacterClass = {
  id: "novice",
  name: "Aventurero",
  role: "Sin especializar",
  description: "Gana XP durante los próximos días para descubrir tu clase.",
  attributes: [],
};

export const DRUID_CLASS: CharacterClass = {
  id: "balance_druid",
  name: "Druida del Equilibrio",
  role: "Híbrido",
  description: "Tus cinco atributos crecen casi por igual: dominas todas las formas.",
  attributes: [],
};

/** Si la diferencia entre el atributo mayor y el menor es menor que esto, es Druida. */
const BALANCE_THRESHOLD = 0.15;

/** Clase dinámica a partir de la XP de los últimos 30 días por atributo. */
export function determineClass(recentXp: Record<Attribute, number>): CharacterClass {
  const ranked = [...ATTRIBUTES].sort((a, b) => recentXp[b] - recentXp[a] || ATTRIBUTES.indexOf(a) - ATTRIBUTES.indexOf(b));
  const max = recentXp[ranked[0]];
  const min = recentXp[ranked[ranked.length - 1]];
  if (max <= 0) return NOVICE_CLASS;
  if ((max - min) / max < BALANCE_THRESHOLD) return DRUID_CLASS;
  const [first, second] = ranked;
  return { ...PAIR_CLASSES[pairKey(first, second)], attributes: [first, second] };
}
