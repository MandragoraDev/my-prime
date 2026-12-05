import Dexie, { type EntityTable, type Table } from "dexie";
import type {
  BodyWeight,
  DailySideQuest,
  Exercise,
  Habit,
  HabitLog,
  ISODateTime,
  JournalEntry,
  Profile,
  SideQuest,
  SyncedTableName,
  TemplateExercise,
  UUID,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
  XpLedgerEntry,
} from "@/types/db";

/**
 * Outbox de sincronización: una entrada por fila con cambios locales sin subir.
 * La clave compuesta [table+row_id] deduplica: varias ediciones de la misma fila
 * se suben una sola vez, leyendo su estado actual en el momento del push.
 */
export interface SyncQueueEntry {
  table: SyncedTableName;
  row_id: UUID;
  queued_at: ISODateTime;
}

/** Almacén clave-valor interno (versión del seed, cursor de sync, …). */
export interface MetaEntry {
  key: string;
  value: string | number | boolean | null;
}

export class PrimeDB extends Dexie {
  profiles!: EntityTable<Profile, "id">;
  exercises!: EntityTable<Exercise, "id">;
  workout_templates!: EntityTable<WorkoutTemplate, "id">;
  template_exercises!: EntityTable<TemplateExercise, "id">;
  workout_sessions!: EntityTable<WorkoutSession, "id">;
  workout_sets!: EntityTable<WorkoutSet, "id">;
  habits!: EntityTable<Habit, "id">;
  habit_logs!: EntityTable<HabitLog, "id">;
  side_quest_catalog!: EntityTable<SideQuest, "id">;
  daily_side_quests!: EntityTable<DailySideQuest, "id">;
  xp_ledger!: EntityTable<XpLedgerEntry, "id">;
  body_weights!: EntityTable<BodyWeight, "id">;
  journal_entries!: EntityTable<JournalEntry, "id">;
  sync_queue!: Table<SyncQueueEntry, [SyncedTableName, UUID]>;
  meta!: EntityTable<MetaEntry, "key">;

  constructor() {
    super("my-prime");

    // Solo se declaran las columnas indexadas. Los booleanos no son claves
    // válidas en IndexedDB: se filtran en memoria.
    this.version(1).stores({
      profiles: "id, updated_at",
      exercises: "id, name, muscle_group, updated_at",
      workout_templates: "id, order_index, updated_at",
      template_exercises: "id, template_id, exercise_id, [template_id+order_index], updated_at",
      workout_sessions: "id, template_id, started_at, finished_at, updated_at",
      workout_sets: "id, session_id, exercise_id, [exercise_id+completed_at], updated_at",
      habits: "id, time_of_day, updated_at",
      habit_logs: "id, habit_id, log_date, [habit_id+log_date], updated_at",
      side_quest_catalog: "id, attribute, rarity, context, updated_at",
      daily_side_quests: "id, quest_id, assigned_date, updated_at",
      xp_ledger: "id, attribute, created_at, [attribute+created_at], [source_type+source_id], updated_at",
      sync_queue: "[table+row_id], queued_at",
      meta: "key",
    });

    // v2: pesaje corporal semanal.
    this.version(2).stores({
      body_weights: "id, measured_on, updated_at",
    });

    // v3: diario estoico (mañana y noche).
    this.version(3).stores({
      journal_entries: "id, entry_date, [entry_date+kind], updated_at",
    });
  }
}

/** Instancia única. Úsala solo desde componentes cliente (IndexedDB no existe en el servidor). */
export const db = new PrimeDB();
