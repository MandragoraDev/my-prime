import { toLocalISODate } from "@/lib/utils";
import type { ISODate, ISODateTime } from "@/types/db";

/**
 * Utilidades de calendario sobre días locales ("YYYY-MM-DD").
 * Todas las cuentas se hacen en la zona horaria del dispositivo: el día del
 * usuario termina a su medianoche, no a la de UTC.
 */

export const DAY_MS = 86_400_000;

export function parseISODate(date: ISODate): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = parseISODate(date);
  d.setDate(d.getDate() + days);
  return toLocalISODate(d);
}

/** Días naturales de `b` a `a` (positivo si `a` es posterior). Seguro ante cambios de horario. */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((parseISODate(a).getTime() - parseISODate(b).getTime()) / DAY_MS);
}

/** Día ISO de la semana: 1 = lunes … 7 = domingo. */
export function isoWeekday(date: ISODate): number {
  const day = parseISODate(date).getDay();
  return day === 0 ? 7 : day;
}

/** Lunes de la semana de `date`. */
export function startOfWeek(date: ISODate): ISODate {
  return addDays(date, 1 - isoWeekday(date));
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

/** Día local en el que ocurrió un instante UTC. */
export function localDateOf(iso: ISODateTime): ISODate {
  return toLocalISODate(new Date(iso));
}

/** Días consecutivos de `from` a `to`, ambos incluidos. */
export function dateRange(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export const WEEKDAY_SHORT = ["L", "M", "X", "J", "V", "S", "D"] as const;
export const WEEKDAY_NAME = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"] as const;

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const dayLong = new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long" });
const dayShort = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short" });
const dayMonth = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" });
const dayMonthYear = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
const monthYear = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" });
const monthShort = new Intl.DateTimeFormat("es-ES", { month: "short" });
const time = new Intl.DateTimeFormat("es-ES", { hour: "2-digit", minute: "2-digit" });

/** "Jueves, 4 de diciembre" */
export function formatDayLong(date: ISODate): string {
  return capitalize(dayLong.format(parseISODate(date)));
}

/** "jue, 4 dic" */
export function formatDayShort(date: ISODate): string {
  return dayShort.format(parseISODate(date));
}

/** "4 dic" */
export function formatDayMonth(date: ISODate): string {
  return dayMonth.format(parseISODate(date));
}

/** "4 dic 2026" */
export function formatDayMonthYear(date: ISODate): string {
  return dayMonthYear.format(parseISODate(date));
}

/** "Diciembre de 2026" */
export function formatMonthYear(date: ISODate): string {
  return capitalize(monthYear.format(parseISODate(date)));
}

/** "dic" */
export function formatMonthShort(date: ISODate): string {
  return monthShort.format(parseISODate(date)).replace(".", "");
}

/** "18:30" */
export function formatTime(iso: ISODateTime): string {
  return time.format(new Date(iso));
}

/** "Hoy", "Ayer", "Hace 3 días" o la fecha corta. */
export function formatRelativeDay(date: ISODate, today: ISODate): string {
  const diff = diffDays(today, date);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Ayer";
  if (diff > 1 && diff < 7) return `Hace ${diff} días`;
  return formatDayMonth(date);
}
