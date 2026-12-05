import { db } from "@/lib/db/dexie";

/**
 * Calculadora de discos para barra. Los ajustes (barra y discos disponibles)
 * son del dispositivo: viven en `meta` y no se sincronizan, porque cada gimnasio
 * tiene su material.
 */

export const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25, 0.5] as const;
export const BAR_OPTIONS = [20, 15, 10, 0] as const;

export interface PlateSettings {
  bar: number;
  plates: number[];
}

export const DEFAULT_PLATE_SETTINGS: PlateSettings = { bar: 20, plates: [25, 20, 15, 10, 5, 2.5, 1.25] };

export const PLATE_SETTINGS_KEY = "plate_settings";

export function parsePlateSettings(value: unknown): PlateSettings {
  if (typeof value !== "string") return DEFAULT_PLATE_SETTINGS;
  try {
    const parsed = JSON.parse(value) as Partial<PlateSettings>;
    const bar = typeof parsed.bar === "number" && parsed.bar >= 0 ? parsed.bar : DEFAULT_PLATE_SETTINGS.bar;
    const plates = Array.isArray(parsed.plates)
      ? parsed.plates.filter((p): p is number => typeof p === "number" && p > 0)
      : DEFAULT_PLATE_SETTINGS.plates;
    return { bar, plates: plates.length ? plates : DEFAULT_PLATE_SETTINGS.plates };
  } catch {
    return DEFAULT_PLATE_SETTINGS;
  }
}

export async function savePlateSettings(settings: PlateSettings): Promise<void> {
  await db.meta.put({ key: PLATE_SETTINGS_KEY, value: JSON.stringify(settings) });
}

export interface PlateLoad {
  /** Discos de un lado, del más pesado (junto al tope) al más ligero. */
  perSide: number[];
  /** Peso total que se consigue con esos discos y la barra. */
  achieved: number;
  exact: boolean;
}

/** Unidad mínima: 0,25 kg (todos los discos son múltiplos). */
const UNIT = 4;

/**
 * Discos por lado para un peso total. Busca la combinación exacta con menos
 * discos; si no existe, la más cercana por debajo. Devuelve `null` si el peso
 * no llega ni a la barra.
 */
export function platesFor(total: number, settings: PlateSettings): PlateLoad | null {
  const perSideKg = (total - settings.bar) / 2;
  if (!(perSideKg >= -1e-9)) return null;
  const target = Math.floor(perSideKg * UNIT + 1e-6);
  if (target === 0) return { perSide: [], achieved: settings.bar, exact: Math.abs(total - settings.bar) < 1e-9 };

  const plates = [...new Set(settings.plates)].sort((a, b) => b - a).map((p) => Math.round(p * UNIT));
  // Mochila sin límite: menos discos para cada cantidad alcanzable.
  const count = new Array<number>(target + 1).fill(Infinity);
  const last = new Array<number>(target + 1).fill(-1);
  count[0] = 0;
  for (let amount = 1; amount <= target; amount++) {
    for (const plate of plates) {
      if (plate <= amount && count[amount - plate] + 1 < count[amount]) {
        count[amount] = count[amount - plate] + 1;
        last[amount] = plate;
      }
    }
  }
  let reach = target;
  while (reach > 0 && count[reach] === Infinity) reach--;

  const perSide: number[] = [];
  for (let amount = reach; amount > 0; amount -= last[amount]) perSide.push(last[amount] / UNIT);
  perSide.sort((a, b) => b - a);
  const exactSide = Math.abs(perSideKg * UNIT - target) < 1e-6;
  return { perSide, achieved: settings.bar + (2 * reach) / UNIT, exact: reach === target && exactSide };
}
