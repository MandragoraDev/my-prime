/**
 * Tipos de dominio compartidos por Dexie (IndexedDB) y Supabase (PostgreSQL).
 * Reflejan 1:1 las tablas de `supabase/schema.sql`: si cambias una, cambia la otra.
 */

export type UUID = string;
/** Fecha-hora ISO 8601 en UTC, p. ej. "2026-12-04T10:30:00.000Z". */
export type ISODateTime = string;
/** Día local del usuario, "YYYY-MM-DD". */
export type ISODate = string;

// ---------------------------------------------------------------------------
// Enumeraciones (en SQL son `text` con CHECK)
// ---------------------------------------------------------------------------

export type Attribute = "STR" | "AGI" | "INT" | "STA" | "WIL";
export type Rarity = "common" | "rare" | "epic";
export type QuestContext = "gym_day" | "home" | "any";
export type SideQuestSlot = "corrective" | "contextual" | "wildcard";

export type EquipmentType = "barbell" | "dumbbell" | "machine" | "cable" | "bodyweight";
/** `total`: peso total de la barra/máquina. `per_hand`: peso de cada mancuerna. */
export type WeightMode = "total" | "per_hand";
export type MuscleGroup =
  | "chest"
  | "upper_back"
  | "lats"
  | "traps"
  | "lower_back"
  | "shoulders"
  | "rear_delts"
  | "biceps"
  | "triceps"
  | "forearms"
  | "abs"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "adductors";

export type SetType = "working" | "warmup";
/** Repeticiones en reserva. `3` significa "3+". */
export type RIR = 0 | 1 | 2 | 3;

export type HabitType = "binary" | "quantitative" | "linked";
export type LinkedEvent = "on_workout_complete";
export type TimeOfDay = "morning" | "afternoon" | "night" | "any";
export type FrequencyType = "daily" | "specific_days" | "x_per_week";

export type XpSourceType = "workout" | "pr" | "habit" | "side_quest" | "bonus";

/** Contenido de `habits.frequency_config` (jsonb). */
export interface FrequencyConfig {
  /** `specific_days`: días ISO de la semana (1 = lunes … 7 = domingo). */
  days?: number[];
  /** `x_per_week`: veces por semana. */
  times_per_week?: number;
}

// ---------------------------------------------------------------------------
// Filas
// ---------------------------------------------------------------------------

/** Columnas comunes a todas las tablas sincronizadas. */
export interface BaseRow {
  /** Generado en el cliente (offline) y compartido con Postgres. */
  id: UUID;
  /** Dueño en Supabase. `null` mientras la fila solo existe en local. */
  user_id: UUID | null;
  created_at: ISODateTime;
  /** Última modificación. En el servidor lo fija un trigger (cursor de sync). */
  updated_at: ISODateTime;
  /** Borrado lógico (tombstone) para propagar eliminaciones al sincronizar. */
  deleted_at: ISODateTime | null;
}

export interface Profile extends BaseRow {
  username: string;
  avatar_url: string | null;
  total_xp: number;
  level: number;
  current_class: string | null;
  str_xp: number;
  agi_xp: number;
  int_xp: number;
  sta_xp: number;
  wil_xp: number;
  /** Para el memento mori (semanas de vida). Opcional. */
  birth_date?: ISODate | null;
  /** `false`: usa Prime solo para hábitos y el gym se oculta. */
  gym_enabled?: boolean;
}

export interface Exercise extends BaseRow {
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscles: MuscleGroup[];
  equipment_type: EquipmentType;
  weight_mode: WeightMode;
  image_url: string | null;
  pinned_notes: string | null;
  is_custom: boolean;
}

export interface WorkoutTemplate extends BaseRow {
  name: string;
  description: string | null;
  /** Posición en la cola rotativa (Día A = 0, Día B = 1, …). */
  order_index: number;
  is_active: boolean;
}

export interface TemplateExercise extends BaseRow {
  template_id: UUID;
  exercise_id: UUID;
  order_index: number;
  target_sets: number;
  target_reps_min: number;
  target_reps_max: number;
  /** Incremento de carga para la doble progresión (kg). */
  weight_increment: number;
  rest_seconds: number;
}

export interface WorkoutSession extends BaseRow {
  template_id: UUID | null;
  name: string;
  started_at: ISODateTime;
  finished_at: ISODateTime | null;
  /** Volumen total en kg (solo series efectivas). */
  total_volume: number;
  notes: string | null;
  xp_earned: number;
}

export interface WorkoutSet extends BaseRow {
  session_id: UUID;
  exercise_id: UUID;
  set_order: number;
  set_type: SetType;
  weight: number;
  reps: number;
  rir: RIR | null;
  estimated_1rm: number | null;
  is_pr: boolean;
  completed_at: ISODateTime | null;
}

export interface Habit extends BaseRow {
  name: string;
  type: HabitType;
  linked_event: LinkedEvent | null;
  target_value: number | null;
  unit: string | null;
  quick_increments: number[];
  time_of_day: TimeOfDay;
  frequency_type: FrequencyType;
  frequency_config: FrequencyConfig;
  attribute: Attribute;
  xp_reward: number;
  /** Días de descanso ("freeze") disponibles al mes sin romper la racha. */
  freezes_per_month: number;
  order_index: number;
  is_active: boolean;
}

export interface HabitLog extends BaseRow {
  habit_id: UUID;
  log_date: ISODate;
  current_value: number;
  completed: boolean;
  is_frozen: boolean;
  xp_earned: number;
}

export interface SideQuest extends BaseRow {
  title: string;
  description: string;
  attribute: Attribute;
  rarity: Rarity;
  context: QuestContext;
  xp_reward: number;
}

export interface DailySideQuest extends BaseRow {
  quest_id: UUID;
  assigned_date: ISODate;
  slot: SideQuestSlot;
  completed: boolean;
  rerolled: boolean;
  completed_at: ISODateTime | null;
}

/**
 * Libro mayor de XP: única fuente de verdad para niveles, clases y buffs.
 * La XP nunca se resta; para revertir una entrada se marca `deleted_at`.
 */
export interface XpLedgerEntry extends BaseRow {
  attribute: Attribute;
  amount: number;
  source_type: XpSourceType;
  source_id: UUID | null;
}

/** Pesaje corporal (pensado para cada lunes). Uno por día: repetir el día lo corrige. */
export interface BodyWeight extends BaseRow {
  measured_on: ISODate;
  weight_kg: number;
}

export type JournalKind = "morning" | "evening";

/**
 * Diario estoico: intención de la mañana y examen de la noche. Una entrada por
 * día y tipo; `answers` guarda las respuestas por clave de pregunta.
 */
export interface JournalEntry extends BaseRow {
  entry_date: ISODate;
  kind: JournalKind;
  answers: Record<string, string>;
}

/** Nombre de tabla → tipo de fila. Fuente única para Dexie, el repositorio y la sync. */
export interface TableRowMap {
  profiles: Profile;
  body_weights: BodyWeight;
  journal_entries: JournalEntry;
  exercises: Exercise;
  workout_templates: WorkoutTemplate;
  template_exercises: TemplateExercise;
  workout_sessions: WorkoutSession;
  workout_sets: WorkoutSet;
  habits: Habit;
  habit_logs: HabitLog;
  side_quest_catalog: SideQuest;
  daily_side_quests: DailySideQuest;
  xp_ledger: XpLedgerEntry;
}

export type SyncedTableName = keyof TableRowMap;
