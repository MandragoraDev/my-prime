const nf0 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });
const compactFmt = new Intl.NumberFormat("es-ES", { notation: "compact", maximumFractionDigits: 1 });

export function formatNumber(value: number, digits: 0 | 1 | 2 = 0): string {
  return (digits === 0 ? nf0 : digits === 1 ? nf1 : nf2).format(value);
}

/** Peso sin unidad: "22,5". */
export function formatWeight(kg: number): string {
  return nf2.format(kg);
}

export function formatKg(kg: number): string {
  return `${nf2.format(kg)} kg`;
}

/** Volumen: "8.450 kg" o "12,4 t". */
export function formatVolume(kg: number): string {
  return kg >= 10_000 ? `${nf1.format(kg / 1000)} t` : `${nf0.format(kg)} kg`;
}

export function formatCompact(value: number): string {
  return compactFmt.format(value);
}

/** Duración legible: "1 h 05 min", "45 min", "40 s". */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} s`;
  const minutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes} min`;
  return `${hours} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/** Reloj: "4:05", "1:02:03". */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const s = totalSeconds % 60;
  const m = Math.floor(totalSeconds / 60) % 60;
  const h = Math.floor(totalSeconds / 3600);
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Acepta coma o punto decimal. Devuelve `null` si no es un número válido ≥ 0. */
export function parseDecimal(input: string): number | null {
  const normalized = input.trim().replace(",", ".");
  if (normalized === "") return null;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}
