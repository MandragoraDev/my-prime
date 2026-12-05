import { db } from "@/lib/db/dexie";
import { alive, insertRow, softDeleteRow, updateRow } from "@/lib/db/repo";
import { isoWeekday, startOfWeek } from "@/lib/dates";
import { round2 } from "@/lib/format";
import { serialize } from "@/lib/lock";
import type { BodyWeight, ISODate, UUID } from "@/types/db";

/** Límites razonables (los mismos que el CHECK de schema.sql). */
export const BODY_WEIGHT_MIN = 20;
export const BODY_WEIGHT_MAX = 400;

export function isValidBodyWeight(kg: number): boolean {
  return Number.isFinite(kg) && kg >= BODY_WEIGHT_MIN && kg <= BODY_WEIGHT_MAX;
}

/** Pesajes vivos, del más antiguo al más reciente. */
export async function listBodyWeights(): Promise<BodyWeight[]> {
  const rows = await db.body_weights.orderBy("measured_on").toArray();
  return rows.filter(alive);
}

/** Registra el peso de un día; si ese día ya tenía pesaje, lo corrige. */
export function saveBodyWeight(date: ISODate, kg: number): Promise<BodyWeight> {
  if (!isValidBodyWeight(kg)) {
    return Promise.reject(new Error(`El peso debe estar entre ${BODY_WEIGHT_MIN} y ${BODY_WEIGHT_MAX} kg.`));
  }
  const weight_kg = round2(kg);
  return serialize(`body_weight:${date}`, async () => {
    const existing = (await db.body_weights.where("measured_on").equals(date).toArray()).find(alive);
    if (existing) {
      await updateRow("body_weights", existing.id, { weight_kg });
      return { ...existing, weight_kg };
    }
    return insertRow("body_weights", { measured_on: date, weight_kg });
  });
}

export function deleteBodyWeight(id: UUID): Promise<void> {
  return softDeleteRow("body_weights", id);
}

/**
 * Peso vigente en una fecha: el último pesaje de ese día o anterior. Si la
 * fecha es previa a todos, se usa el primero (mejor aproximación disponible).
 * `entries` debe venir ordenado por fecha ascendente.
 */
export function weightOn(entries: BodyWeight[], date: ISODate): number | null {
  if (entries.length === 0) return null;
  let found: BodyWeight | null = null;
  for (const entry of entries) {
    if (entry.measured_on > date) break;
    found = entry;
  }
  return (found ?? entries[0]).weight_kg;
}

/**
 * ¿Toca pedir el pesaje hoy? Los lunes, si aún no hay pesaje esta semana; y
 * cualquier día mientras no exista ninguno (para empezar el registro).
 */
export function weighInDue(entries: BodyWeight[], today: ISODate): boolean {
  if (entries.length === 0) return true;
  if (isoWeekday(today) !== 1) return false;
  const weekStart = startOfWeek(today);
  return !entries.some((e) => e.measured_on >= weekStart && e.measured_on <= today);
}
