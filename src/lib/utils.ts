import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ISODate, ISODateTime, UUID } from "@/types/db";

/** Combina clases condicionales resolviendo conflictos de Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function nowIso(): ISODateTime {
  return new Date().toISOString();
}

/**
 * UUID v4. `crypto.randomUUID` solo existe en contextos seguros (https o
 * localhost); al probar desde el móvil por IP de la LAN se usa el respaldo.
 */
export function newId(): UUID {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Día local del usuario como "YYYY-MM-DD" (no UTC: el día termina a medianoche local). */
export function toLocalISODate(date: Date = new Date()): ISODate {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
