import type {
  Attribute,
  EquipmentType,
  MuscleGroup,
  QuestContext,
  Rarity,
  TimeOfDay,
  WeightMode,
} from "@/types/db";

// Los colores hex se repiten como tokens en `src/app/globals.css` (@theme):
// aquí se usan para SVG, gráficas y estilos inline. Mantenlos sincronizados.

export const ATTRIBUTES: readonly Attribute[] = ["STR", "AGI", "INT", "STA", "WIL"];

export const ATTRIBUTE_META: Record<
  Attribute,
  { label: string; color: string; description: string }
> = {
  STR: { label: "Fuerza", color: "#C15F4D", description: "Entrenamiento de fuerza y récords personales." },
  AGI: { label: "Agilidad", color: "#75A869", description: "Cardio, movilidad y movimiento diario." },
  INT: { label: "Intelecto", color: "#518FC2", description: "Lectura, estudio y aprendizaje." },
  STA: { label: "Aguante", color: "#BF9840", description: "Hidratación, nutrición y descanso." },
  WIL: { label: "Disciplina", color: "#985A96", description: "Constancia, autocontrol y hábitos." },
};

/** Acento secundario de STR (degradados terracota → ocre). */
export const STR_ACCENT = "#D48B52";

export const RARITY_META: Record<Rarity, { label: string; color: string; xp: number }> = {
  common: { label: "Común", color: "#75A869", xp: 20 },
  rare: { label: "Rara", color: "#518FC2", xp: 45 },
  epic: { label: "Épica", color: "#985A96", xp: 100 },
};

/** Tokens del tema que también se necesitan en SVG (mismos hex que globals.css). */
export const THEME = {
  bg: "#0d0c0a",
  panel: "#161513",
  text: "#e8e4dc",
  dim: "#918b81",
  accent: "#cea17a",
  accentDeep: "#885e41",
  restedFrom: "#518fc2",
  restedTo: "#985a96",
} as const;

export const QUEST_CONTEXT_LABEL: Record<QuestContext, string> = {
  gym_day: "Día de gym",
  home: "En casa",
  any: "Cualquier lugar",
};

/** XP base por acción (spec §4.C.2). Los multiplicadores de buffs se aplican aparte. */
export const XP_REWARDS = {
  habitBinary: 15,
  habitQuantitative: 25,
  workoutStr: 60,
  workoutWil: 15,
  personalRecord: 20,
  allMainQuestsBonus: 25,
  journalEntry: 15,
} as const;

export type BodyRegion = "chest" | "back" | "legs" | "shoulders" | "arms" | "core";

export const BODY_REGION_LABEL: Record<BodyRegion, string> = {
  chest: "Pecho",
  back: "Espalda",
  legs: "Pierna",
  shoulders: "Hombros",
  arms: "Brazos",
  core: "Core",
};

export const MUSCLE_GROUP_META: Record<MuscleGroup, { label: string; region: BodyRegion }> = {
  chest: { label: "Pecho", region: "chest" },
  upper_back: { label: "Espalda alta", region: "back" },
  lats: { label: "Dorsales", region: "back" },
  traps: { label: "Trapecios", region: "back" },
  lower_back: { label: "Zona lumbar", region: "back" },
  shoulders: { label: "Deltoides", region: "shoulders" },
  rear_delts: { label: "Deltoides posterior", region: "shoulders" },
  biceps: { label: "Bíceps", region: "arms" },
  triceps: { label: "Tríceps", region: "arms" },
  forearms: { label: "Antebrazos", region: "arms" },
  abs: { label: "Abdominales", region: "core" },
  quads: { label: "Cuádriceps", region: "legs" },
  hamstrings: { label: "Isquiotibiales", region: "legs" },
  glutes: { label: "Glúteos", region: "legs" },
  calves: { label: "Gemelos", region: "legs" },
  adductors: { label: "Aductores", region: "legs" },
};

export const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_META) as MuscleGroup[];

export const EQUIPMENT_LABEL: Record<EquipmentType, string> = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  machine: "Máquina",
  cable: "Polea",
  bodyweight: "Peso corporal",
};

export const WEIGHT_MODE_LABEL: Record<WeightMode, string> = {
  total: "total barra",
  per_hand: "por mancuerna",
};

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  morning: "Mañana",
  afternoon: "Tarde",
  night: "Noche",
  any: "Cualquier momento",
};

/** Valores por defecto de la doble progresión según el material. */
export const EQUIPMENT_DEFAULTS: Record<
  EquipmentType,
  { increment: number; rest: number; repsMin: number; repsMax: number }
> = {
  barbell: { increment: 2.5, rest: 150, repsMin: 6, repsMax: 10 },
  dumbbell: { increment: 2, rest: 90, repsMin: 8, repsMax: 12 },
  machine: { increment: 5, rest: 90, repsMin: 8, repsMax: 12 },
  cable: { increment: 2.5, rest: 75, repsMin: 10, repsMax: 15 },
  bodyweight: { increment: 2.5, rest: 90, repsMin: 8, repsMax: 15 },
};

export const REST_OPTIONS = [45, 60, 75, 90, 120, 150, 180, 240] as const;

// ---------------------------------------------------------------------------
// Visualización (validado con el skill dataviz sobre la superficie #161513)
// ---------------------------------------------------------------------------

/** Series categóricas: azul pizarra (primaria) y terracota (secundaria). */
export const CHART_SERIES = { primary: "#5998cd", secondary: "#d38151" } as const;

export const CHART_CHROME = {
  surface: THEME.panel,
  grid: "#25221f",
  axis: "#383530",
  tick: "#ada79d",
} as const;

/** Rampa secuencial laurel del heatmap anual (nivel 1 → 4). El 0 es la celda vacía. */
export const HEATMAP_RAMP = ["#315129", "#46703d", "#609355", "#82b976"] as const;
export const HEATMAP_EMPTY = "#24211f";

/** Rampa terracota (un solo tono) del mapa corporal muscular, de poco a mucho trabajo. */
export const MUSCLE_RAMP = ["#763927", "#9d5037", "#c5694c", "#e4896c"] as const;
export const MUSCLE_IDLE = "#272320";
export const MUSCLE_SILHOUETTE = "#1b1916";
