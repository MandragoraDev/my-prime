import { XP_REWARDS } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { alive, insertRow, insertRows, softDeleteRows, updateRow, type NewRow } from "@/lib/db/repo";
import { epley1RM, setVolume, targetsFor, type SessionBest } from "@/lib/gym/progression";
import { triggerLinkedEvent } from "@/lib/habits/actions";
import { round2 } from "@/lib/format";
import { serialize } from "@/lib/lock";
import { syncAchievements } from "@/lib/rpg/achievements";
import { awardXp, loadEffects, refreshProfile, revokeXp } from "@/lib/rpg/xp";
import { nowIso, toLocalISODate } from "@/lib/utils";
import type { Attribute, Exercise, TemplateExercise, UUID, WorkoutSession, WorkoutSet } from "@/types/db";

/**
 * Entreno activo. Todo se persiste en IndexedDB al instante: si el navegador
 * cierra la pestaña a mitad de sesión, el entreno sigue ahí al volver.
 *
 * `set_order` codifica la posición: hueco del ejercicio × 100 + nº de serie.
 * Así el orden de los ejercicios y el de sus series viven en la misma columna.
 */
export const SLOT_SIZE = 100;

export function slotOf(set: Pick<WorkoutSet, "set_order">): number {
  return Math.floor(set.set_order / SLOT_SIZE);
}

function draftSet(sessionId: UUID, exerciseId: UUID, setOrder: number): NewRow<"workout_sets"> {
  return {
    session_id: sessionId,
    exercise_id: exerciseId,
    set_order: setOrder,
    set_type: "working",
    weight: 0,
    reps: 0,
    rir: null,
    estimated_1rm: null,
    is_pr: false,
    completed_at: null,
  };
}

export async function getActiveSession(): Promise<WorkoutSession | undefined> {
  const open = await db.workout_sessions.filter((s) => !s.deleted_at && !s.finished_at).toArray();
  return open.sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
}

/** Último entreno terminado. Con `fromTemplate`, solo los hechos con rutina (base de la cola rotativa). */
export async function getLastFinishedSession(fromTemplate = false): Promise<WorkoutSession | undefined> {
  return db.workout_sessions
    .orderBy("finished_at")
    .reverse()
    .filter((s) => alive(s) && (!fromTemplate || s.template_id !== null))
    .first();
}

async function sessionSets(sessionId: UUID): Promise<WorkoutSet[]> {
  const sets = await db.workout_sets.where("session_id").equals(sessionId).filter(alive).toArray();
  return sets.sort((a, b) => a.set_order - b.set_order);
}

async function templateExercisesOf(templateId: UUID | null): Promise<TemplateExercise[]> {
  if (!templateId) return [];
  const rows = await db.template_exercises.where("template_id").equals(templateId).filter(alive).toArray();
  return rows.sort((a, b) => a.order_index - b.order_index);
}

/** Empieza un entreno (o devuelve el que ya está en curso). Precrea las series de la plantilla. */
export function startWorkout(templateId: UUID | null): Promise<WorkoutSession> {
  return serialize("workout:start", async () => {
    const active = await getActiveSession();
    if (active) return active;

    const template = templateId ? await db.workout_templates.get(templateId) : undefined;
    const session = await insertRow("workout_sessions", {
      template_id: alive(template) ? template.id : null,
      name: alive(template) ? template.name : "Entreno libre",
      started_at: nowIso(),
      finished_at: null,
      total_volume: 0,
      notes: null,
      xp_earned: 0,
    });

    const tes = await templateExercisesOf(session.template_id);
    const sets = tes.flatMap((te, i) =>
      Array.from({ length: te.target_sets }, (_, k) => draftSet(session.id, te.exercise_id, (i + 1) * SLOT_SIZE + k + 1)),
    );
    await insertRows("workout_sets", sets);
    return session;
  });
}

export function addExercisesToSession(session: WorkoutSession, exerciseIds: UUID[]): Promise<void> {
  return serialize(`session:${session.id}`, async () => {
    const sets = await sessionSets(session.id);
    const present = new Set(sets.map((s) => s.exercise_id));
    let slot = sets.reduce((max, s) => Math.max(max, slotOf(s)), 0);
    const tes = await templateExercisesOf(session.template_id);
    const exercises = await db.exercises.bulkGet(exerciseIds);

    const drafts: NewRow<"workout_sets">[] = [];
    exerciseIds.forEach((id, i) => {
      if (present.has(id)) return;
      slot++;
      const count = targetsFor(exercises[i], tes.find((t) => t.exercise_id === id)).sets;
      for (let k = 1; k <= count; k++) drafts.push(draftSet(session.id, id, slot * SLOT_SIZE + k));
    });
    await insertRows("workout_sets", drafts);
  });
}

export function addSet(sessionId: UUID, exerciseId: UUID): Promise<void> {
  return serialize(`session:${sessionId}`, async () => {
    const group = (await sessionSets(sessionId)).filter((s) => s.exercise_id === exerciseId);
    if (group.length === 0) return;
    const last = group[group.length - 1];
    if (last.set_order % SLOT_SIZE >= SLOT_SIZE - 1) return;
    await insertRow("workout_sets", draftSet(sessionId, exerciseId, last.set_order + 1));
  });
}

/** Quita la última serie sin completar del ejercicio (o la última, si todas están hechas). */
export function removeLastSet(sessionId: UUID, exerciseId: UUID): Promise<void> {
  return serialize(`session:${sessionId}`, async () => {
    const group = (await sessionSets(sessionId)).filter((s) => s.exercise_id === exerciseId);
    if (group.length <= 1) return;
    const target = [...group].reverse().find((s) => !s.completed_at) ?? group[group.length - 1];
    await softDeleteRows("workout_sets", [target.id]);
    await recomputePRs(sessionId, exerciseId);
  });
}

export function removeExerciseFromSession(sessionId: UUID, exerciseId: UUID): Promise<void> {
  return serialize(`session:${sessionId}`, async () => {
    const group = (await sessionSets(sessionId)).filter((s) => s.exercise_id === exerciseId);
    await softDeleteRows(
      "workout_sets",
      group.map((s) => s.id),
    );
  });
}

/** Mejor 1RM estimado del ejercicio fuera de esta sesión. `null` si nunca se ha hecho. */
export async function getHistoricalBest(exerciseId: UUID, excludeSessionId: UUID | null): Promise<number | null> {
  const sets = await db.workout_sets
    .where("exercise_id")
    .equals(exerciseId)
    .filter((s) => alive(s) && s.session_id !== excludeSessionId && !!s.completed_at && s.set_type === "working")
    .toArray();
  if (sets.length === 0) return null;
  return Math.max(...sets.map((s) => s.estimated_1rm ?? epley1RM(s.weight, s.reps)));
}

export interface PreviousPerformance {
  sessionId: UUID;
  date: string;
  working: WorkoutSet[];
  warmup: WorkoutSet[];
}

/** Mejor 1RM y peso máximo por sesión terminada con el ejercicio, en orden cronológico. */
export async function getExerciseHistory(exerciseId: UUID, excludeSessionId: UUID | null): Promise<SessionBest[]> {
  const sets = await db.workout_sets
    .where("exercise_id")
    .equals(exerciseId)
    .filter((s) => alive(s) && s.session_id !== excludeSessionId && !!s.completed_at && s.set_type === "working")
    .toArray();
  const sessions = (await db.workout_sessions.bulkGet([...new Set(sets.map((s) => s.session_id))]))
    .filter((s): s is WorkoutSession => alive(s) && !!s.finished_at)
    .sort((a, b) => a.started_at.localeCompare(b.started_at));
  return sessions.map((session) => {
    const group = sets.filter((s) => s.session_id === session.id);
    return {
      e1rm: Math.max(...group.map((s) => s.estimated_1rm ?? epley1RM(s.weight, s.reps))),
      topWeight: Math.max(...group.map((s) => s.weight)),
    };
  });
}

/** Series de la última sesión en la que se hizo el ejercicio (para el Ghost Text y la progresión). */
export async function getPreviousPerformance(
  exerciseId: UUID,
  excludeSessionId: UUID | null,
): Promise<PreviousPerformance | null> {
  const sets = await db.workout_sets
    .where("exercise_id")
    .equals(exerciseId)
    .filter((s) => alive(s) && s.session_id !== excludeSessionId && !!s.completed_at)
    .toArray();
  if (sets.length === 0) return null;

  const latest = sets.reduce((a, b) => ((a.completed_at ?? "") > (b.completed_at ?? "") ? a : b));
  const group = sets.filter((s) => s.session_id === latest.session_id).sort((a, b) => a.set_order - b.set_order);
  return {
    sessionId: latest.session_id,
    date: latest.completed_at ?? latest.created_at,
    working: group.filter((s) => s.set_type === "working"),
    warmup: group.filter((s) => s.set_type === "warmup"),
  };
}

/**
 * Marca como PR la mejor serie efectiva de la sesión si supera el mejor 1RM
 * histórico (como mucho un PR por ejercicio y sesión). Sin historial no hay PR:
 * la primera vez solo se establece la marca.
 */
async function recomputePRs(sessionId: UUID, exerciseId: UUID): Promise<UUID | null> {
  const historicalBest = await getHistoricalBest(exerciseId, sessionId);
  const sets = (await sessionSets(sessionId)).filter((s) => s.exercise_id === exerciseId);

  let prSet: WorkoutSet | null = null;
  if (historicalBest !== null) {
    for (const s of sets) {
      if (!s.completed_at || s.set_type !== "working" || s.estimated_1rm == null) continue;
      if (s.estimated_1rm <= historicalBest + 0.001) continue;
      if (!prSet || s.estimated_1rm > (prSet.estimated_1rm ?? 0)) prSet = s;
    }
  }

  for (const s of sets) {
    const shouldBe = s.id === prSet?.id;
    if (s.is_pr !== shouldBe) await updateRow("workout_sets", s.id, { is_pr: shouldBe });
  }
  return prSet?.id ?? null;
}

function estimateFor(set: Pick<WorkoutSet, "set_type">, weight: number, reps: number): number | null {
  if (set.set_type !== "working") return null;
  const value = epley1RM(weight, reps);
  return value > 0 ? value : null;
}

export interface SetResult {
  completed: boolean;
  /** La serie acaba de convertirse en PR ("Golpe Crítico"). */
  newPr: boolean;
  estimated1rm: number | null;
}

/** Completa o desmarca una serie. Al completar calcula el 1RM y detecta PRs. */
export function toggleSetComplete(setId: UUID, values: { weight: number; reps: number }): Promise<SetResult> {
  return withSet(setId, async (set) => {
    if (set.completed_at) {
      await updateRow("workout_sets", set.id, { completed_at: null, estimated_1rm: null, is_pr: false });
      await recomputePRs(set.session_id, set.exercise_id);
      return { completed: false, newPr: false, estimated1rm: null };
    }
    const estimated = estimateFor(set, values.weight, values.reps);
    await updateRow("workout_sets", set.id, {
      weight: round2(values.weight),
      reps: Math.round(values.reps),
      completed_at: nowIso(),
      estimated_1rm: estimated,
    });
    const prId = await recomputePRs(set.session_id, set.exercise_id);
    return { completed: true, newPr: prId === set.id, estimated1rm: estimated };
  });
}

/** Edita peso/reps/RIR. Si la serie ya estaba completada, recalcula 1RM y PRs. */
export function updateSetValues(
  setId: UUID,
  patch: Partial<Pick<WorkoutSet, "weight" | "reps" | "rir">>,
): Promise<{ newPr: boolean }> {
  return withSet(setId, async (set) => {
    const next = { ...set, ...patch };
    const changesLoad = patch.weight !== undefined || patch.reps !== undefined;
    if (!set.completed_at || !changesLoad) {
      await updateRow("workout_sets", set.id, patch);
      return { newPr: false };
    }
    await updateRow("workout_sets", set.id, { ...patch, estimated_1rm: estimateFor(set, next.weight, next.reps) });
    const prId = await recomputePRs(set.session_id, set.exercise_id);
    return { newPr: prId === set.id && !set.is_pr };
  });
}

/** Alterna entre serie efectiva y calentamiento (W). Las W no cuentan para PRs ni progresión. */
export function toggleSetType(setId: UUID): Promise<void> {
  return withSet(setId, async (set) => {
    const setType = set.set_type === "working" ? "warmup" : "working";
    await updateRow("workout_sets", set.id, {
      set_type: setType,
      estimated_1rm: set.completed_at ? estimateFor({ set_type: setType }, set.weight, set.reps) : null,
      is_pr: false,
    });
    await recomputePRs(set.session_id, set.exercise_id);
  });
}

async function withSet<T>(setId: UUID, task: (set: WorkoutSet) => Promise<T>): Promise<T> {
  const set = await db.workout_sets.get(setId);
  if (!alive(set)) throw new Error("La serie ya no existe.");
  return serialize(`session:${set.session_id}`, async () => {
    const fresh = await db.workout_sets.get(setId);
    if (!alive(fresh)) throw new Error("La serie ya no existe.");
    return task(fresh);
  });
}

// ---------------------------------------------------------------------------
// Temporizador de descanso (local, no se sincroniza)
// ---------------------------------------------------------------------------

export interface RestTimer {
  /** `rest_end_timestamp`: instante (ms) en que termina el descanso. */
  endsAt: number;
  durationMs: number;
  exerciseId: UUID | null;
}

const REST_KEY = "rest_timer";

export function parseRestTimer(value: unknown): RestTimer | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as RestTimer;
    return typeof parsed.endsAt === "number" ? parsed : null;
  } catch {
    return null;
  }
}

export async function startRestTimer(seconds: number, exerciseId: UUID | null): Promise<void> {
  const timer: RestTimer = { endsAt: Date.now() + seconds * 1000, durationMs: seconds * 1000, exerciseId };
  await db.meta.put({ key: REST_KEY, value: JSON.stringify(timer) });
}

export async function adjustRestTimer(deltaSeconds: number): Promise<void> {
  const timer = parseRestTimer((await db.meta.get(REST_KEY))?.value);
  if (!timer) return;
  const endsAt = Math.max(Date.now(), timer.endsAt + deltaSeconds * 1000);
  const next: RestTimer = { ...timer, endsAt, durationMs: Math.max(1000, timer.durationMs + deltaSeconds * 1000) };
  await db.meta.put({ key: REST_KEY, value: JSON.stringify(next) });
}

export async function clearRestTimer(): Promise<void> {
  await db.meta.delete(REST_KEY);
}

export const REST_TIMER_KEY = REST_KEY;

// ---------------------------------------------------------------------------
// Fin de sesión
// ---------------------------------------------------------------------------

export interface WorkoutRecap {
  sessionId: UUID;
  name: string;
  durationMs: number;
  volume: number;
  setsCompleted: number;
  exercisesCount: number;
  prs: { exerciseName: string; weight: number; reps: number; estimated1rm: number }[];
  xp: { label: string; attribute: Attribute; amount: number }[];
  linkedHabits: { name: string; xp: number }[];
  bonusXp: number | null;
  totalXp: number;
}

export class EmptyWorkoutError extends Error {
  constructor() {
    super("Completa al menos una serie para terminar el entreno.");
  }
}

export function finishWorkout(sessionId: UUID): Promise<WorkoutRecap> {
  return serialize(`session:${sessionId}`, async () => {
    const session = await db.workout_sessions.get(sessionId);
    if (!alive(session) || session.finished_at) throw new Error("Este entreno ya no está en curso.");

    const sets = await sessionSets(sessionId);
    const done = sets.filter((s) => s.completed_at);
    if (done.length === 0) throw new EmptyWorkoutError();

    await softDeleteRows(
      "workout_sets",
      sets.filter((s) => !s.completed_at).map((s) => s.id),
    );

    const exerciseIds = [...new Set(done.map((s) => s.exercise_id))];
    const exercises = new Map(
      (await db.exercises.bulkGet(exerciseIds)).filter((e): e is Exercise => !!e).map((e) => [e.id, e]),
    );
    const working = done.filter((s) => s.set_type === "working");
    const volume = round2(working.reduce((sum, s) => sum + setVolume(s, exercises.get(s.exercise_id)), 0));
    const finishedAt = nowIso();
    await updateRow("workout_sessions", sessionId, { finished_at: finishedAt, total_volume: volume });

    // Los buffs se evalúan con la sesión ya terminada: el 3.er entreno de la semana activa Furia del Hierro.
    const effects = await loadEffects();
    const xp: WorkoutRecap["xp"] = [];
    const str = await awardXp(
      { attribute: "STR", base: XP_REWARDS.workoutStr, source_type: "workout", source_id: sessionId },
      effects,
    );
    xp.push({ label: "Sesión completada", attribute: "STR", amount: str.amount });
    const wil = await awardXp(
      { attribute: "WIL", base: XP_REWARDS.workoutWil, source_type: "workout", source_id: sessionId },
      effects,
    );
    xp.push({ label: "Constancia", attribute: "WIL", amount: wil.amount });

    const prSets = working.filter((s) => s.is_pr);
    const prs: WorkoutRecap["prs"] = [];
    for (const set of prSets) {
      const entry = await awardXp(
        { attribute: "STR", base: XP_REWARDS.personalRecord, source_type: "pr", source_id: set.id },
        effects,
      );
      const name = exercises.get(set.exercise_id)?.name ?? "Ejercicio";
      xp.push({ label: `Golpe Crítico · ${name}`, attribute: "STR", amount: entry.amount });
      prs.push({ exerciseName: name, weight: set.weight, reps: set.reps, estimated1rm: set.estimated_1rm ?? 0 });
    }

    const sessionXp = xp.reduce((sum, x) => sum + x.amount, 0);
    await updateRow("workout_sessions", sessionId, { xp_earned: sessionXp });

    const linked = await triggerLinkedEvent("on_workout_complete", toLocalISODate());
    const bonusXp = linked.reduce<number | null>((acc, l) => (l.bonusXp ? (acc ?? 0) + l.bonusXp : acc), null);
    await clearRestTimer();
    await refreshProfile();

    return {
      sessionId,
      name: session.name,
      durationMs: Date.parse(finishedAt) - Date.parse(session.started_at),
      volume,
      setsCompleted: done.length,
      exercisesCount: exerciseIds.length,
      prs,
      xp,
      linkedHabits: linked.map((l) => ({ name: l.habit.name, xp: l.xp })),
      bonusXp,
      totalXp: sessionXp + linked.reduce((sum, l) => sum + l.xp, 0) + (bonusXp ?? 0),
    };
  });
}

/** Descarta el entreno en curso (no otorga XP). */
export function cancelWorkout(sessionId: UUID): Promise<void> {
  return serialize(`session:${sessionId}`, async () => {
    const sets = await sessionSets(sessionId);
    await softDeleteRows(
      "workout_sets",
      sets.map((s) => s.id),
    );
    await softDeleteRows("workout_sessions", [sessionId]);
    await clearRestTimer();
  });
}

/** Borra una sesión del historial y revierte su XP (sesión y PRs). */
export function deleteSession(sessionId: UUID): Promise<void> {
  return serialize(`session:${sessionId}`, async () => {
    const sets = await sessionSets(sessionId);
    await revokeXp("workout", sessionId);
    for (const set of sets) if (set.is_pr) await revokeXp("pr", set.id);
    await softDeleteRows(
      "workout_sets",
      sets.map((s) => s.id),
    );
    await softDeleteRows("workout_sessions", [sessionId]);
    await refreshProfile();
    await syncAchievements({ allowRevoke: true });
  });
}

// ---------------------------------------------------------------------------
// Corrección de sesiones terminadas
// ---------------------------------------------------------------------------

export interface SetCorrection {
  id: UUID;
  weight: number;
  reps: number;
}

export interface CorrectionResult {
  changed: boolean;
  prsGained: number;
  prsLost: number;
}

/** Límites de una serie corregida a mano (los mismos que admite Postgres). */
export const MAX_SET_WEIGHT = 2000;
export const MAX_SET_REPS = 200;

/**
 * Corrige peso/reps (o borra series) de una sesión ya terminada y recalcula
 * todo lo que depende de ellas: 1RM estimado, volumen, récords del ejercicio
 * en orden cronológico (arreglar una serie puede quitar un PR o dárselo a una
 * sesión posterior) y la XP de esos récords.
 */
export function correctFinishedSession(
  sessionId: UUID,
  corrections: SetCorrection[],
  removedIds: UUID[],
): Promise<CorrectionResult> {
  return serialize(`session:${sessionId}`, async () => {
    const session = await db.workout_sessions.get(sessionId);
    if (!alive(session) || !session.finished_at) throw new Error("Esta sesión ya no existe.");

    const sets = (await sessionSets(sessionId)).filter((s) => s.completed_at);
    const removed = new Set(removedIds);
    if (sets.every((s) => removed.has(s.id))) {
      throw new Error("La sesión necesita al menos una serie. Si sobra entera, elimínala.");
    }

    const touched = new Set<UUID>();
    for (const set of sets) {
      if (!removed.has(set.id)) continue;
      await softDeleteRows("workout_sets", [set.id]);
      touched.add(set.exercise_id);
    }
    for (const fix of corrections) {
      const set = sets.find((s) => s.id === fix.id);
      if (!set || removed.has(set.id)) continue;
      const weight = round2(fix.weight);
      const reps = Math.round(fix.reps);
      if (!(weight >= 0 && weight <= MAX_SET_WEIGHT && reps >= 1 && reps <= MAX_SET_REPS)) {
        throw new Error("Revisa los valores: peso entre 0 y 2000 kg y de 1 a 200 reps.");
      }
      if (set.weight === weight && set.reps === reps) continue;
      await updateRow("workout_sets", set.id, { weight, reps, estimated_1rm: estimateFor(set, weight, reps) });
      touched.add(set.exercise_id);
    }
    if (touched.size === 0) return { changed: false, prsGained: 0, prsLost: 0 };

    // Volumen de la sesión.
    const remaining = (await sessionSets(sessionId)).filter((s) => s.completed_at && s.set_type === "working");
    const exercises = new Map(
      (await db.exercises.bulkGet([...new Set(remaining.map((s) => s.exercise_id))]))
        .filter((e): e is Exercise => !!e)
        .map((e) => [e.id, e]),
    );
    const volume = round2(remaining.reduce((sum, s) => sum + setVolume(s, exercises.get(s.exercise_id)), 0));
    if (volume !== session.total_volume) await updateRow("workout_sessions", sessionId, { total_volume: volume });

    // Récords: XP de las series borradas que eran PR y cadena cronológica de cada ejercicio tocado.
    let prsLost = 0;
    for (const set of sets) {
      if (removed.has(set.id) && set.is_pr) {
        await revokeXp("pr", set.id);
        prsLost++;
      }
    }
    const effects = await loadEffects();
    const affectedSessions = new Set<UUID>([sessionId]);
    let prsGained = 0;
    for (const exerciseId of touched) {
      const result = await rebuildPrChain(exerciseId, effects);
      prsGained += result.gained;
      prsLost += result.lost;
      for (const id of result.sessions) affectedSessions.add(id);
    }
    for (const id of affectedSessions) await refreshSessionXp(id);
    await refreshProfile();
    await syncAchievements({ allowRevoke: true });
    return { changed: true, prsGained, prsLost };
  });
}

/**
 * Recalcula los PR de un ejercicio recorriendo las sesiones terminadas en orden:
 * una sesión tiene PR si su mejor serie supera el mejor 1RM de las anteriores
 * (la primera vez solo marca la referencia). Otorga o revierte la XP de los PR
 * que cambian. El entreno en curso se recalcula aparte, con su propio cerrojo.
 */
async function rebuildPrChain(
  exerciseId: UUID,
  effects: Awaited<ReturnType<typeof loadEffects>>,
): Promise<{ gained: number; lost: number; sessions: UUID[] }> {
  const sets = await db.workout_sets
    .where("exercise_id")
    .equals(exerciseId)
    .filter((s) => alive(s) && !!s.completed_at)
    .toArray();
  const sessionIds = [...new Set(sets.map((s) => s.session_id))];
  const sessions = (await db.workout_sessions.bulkGet(sessionIds)).filter(
    (s): s is WorkoutSession => alive(s) && !!s.finished_at,
  );
  sessions.sort((a, b) => a.started_at.localeCompare(b.started_at));

  let best: number | null = null;
  let gained = 0;
  let lost = 0;
  const changedSessions: UUID[] = [];
  for (const session of sessions) {
    const group = sets.filter((s) => s.session_id === session.id);
    const working = group.filter((s) => s.set_type === "working");
    let prSet: WorkoutSet | null = null;
    if (best !== null) {
      for (const s of working) {
        if (s.estimated_1rm == null || s.estimated_1rm <= best + 0.001) continue;
        if (!prSet || s.estimated_1rm > (prSet.estimated_1rm ?? 0)) prSet = s;
      }
    }
    for (const s of working) best = Math.max(best ?? 0, s.estimated_1rm ?? epley1RM(s.weight, s.reps));

    for (const s of group) {
      const shouldBe = s.id === prSet?.id;
      if (s.is_pr === shouldBe) continue;
      await updateRow("workout_sets", s.id, { is_pr: shouldBe });
      if (shouldBe) {
        await awardXp({ attribute: "STR", base: XP_REWARDS.personalRecord, source_type: "pr", source_id: s.id }, effects);
        gained++;
      } else {
        await revokeXp("pr", s.id);
        lost++;
      }
      if (!changedSessions.includes(session.id)) changedSessions.push(session.id);
    }
  }

  const active = await getActiveSession();
  if (active && sets.some((s) => s.session_id === active.id)) {
    await serialize(`session:${active.id}`, () => recomputePRs(active.id, exerciseId));
  }
  return { gained, lost, sessions: changedSessions };
}

/** `xp_earned` de la sesión = XP vigente del entreno + la de sus récords. */
async function refreshSessionXp(sessionId: UUID): Promise<void> {
  const session = await db.workout_sessions.get(sessionId);
  if (!alive(session) || !session.finished_at) return;
  const setIds = (await db.workout_sets.where("session_id").equals(sessionId).filter(alive).toArray()).map((s) => s.id);
  const entries = await db.xp_ledger
    .where("[source_type+source_id]")
    .anyOf([["workout", sessionId], ...setIds.map((id) => ["pr", id])])
    .filter(alive)
    .toArray();
  const total = entries.reduce((sum, e) => sum + e.amount, 0);
  if (total !== session.xp_earned) await updateRow("workout_sessions", sessionId, { xp_earned: total });
}

export async function updateSessionNotes(sessionId: UUID, notes: string): Promise<void> {
  await updateRow("workout_sessions", sessionId, { notes: notes.trim() || null });
}
