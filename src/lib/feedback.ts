/**
 * Feedback físico: vibración (`navigator.vibrate`) y un aviso sonoro suave
 * generado con Web Audio (sin archivos que descargar ni cachear).
 * Todo es opcional: en iOS Safari `vibrate` no existe y simplemente no ocurre nada.
 */

const PATTERNS = {
  tap: 8,
  success: [12, 40, 18],
  crit: [30, 40, 30, 40, 90],
  timer: [220, 120, 220, 120, 320],
  levelUp: [40, 60, 40, 60, 160],
  warn: [60, 50, 60],
} satisfies Record<string, number | number[]>;

export type HapticPattern = keyof typeof PATTERNS;

export function haptic(pattern: HapticPattern = "tap"): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Algunos navegadores lanzan si no hubo interacción previa del usuario.
  }
}

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioContext ??= new Ctor();
  return audioContext;
}

/**
 * Desbloquea el audio. Los navegadores exigen un gesto del usuario para crear
 * sonido: llámalo desde un click (p. ej. al completar una serie) para que el
 * aviso del temporizador pueda sonar más tarde sin gesto.
 */
export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") void ctx.resume();
}

/** Clave de `meta`: sonido al terminar el descanso (del dispositivo; por defecto, activado). */
export const SOUND_KEY = "rest_sound";

export function soundEnabled(value: unknown): boolean {
  return value !== false;
}

/**
 * Cuenco tibetano: un golpe grave con parciales inarmónicos que se apagan
 * despacio, y un segundo golpe más suave. Se oye sin sobresaltar.
 */
export function playChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  const strike = (at: number, volume: number) => {
    const fundamental = 330;
    // Parciales típicos de un cuenco (no son múltiplos exactos) y un batido leve en la fundamental.
    const partials: [number, number, number][] = [
      [fundamental, 1, 3.2],
      [fundamental + 1.6, 0.6, 3.2],
      [fundamental * 2.71, 0.35, 2.2],
      [fundamental * 5.15, 0.12, 1.2],
    ];
    for (const [frequency, weight, decay] of partials) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(volume * weight, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + decay + 0.05);
    }
  };
  strike(ctx.currentTime, 0.16);
  strike(ctx.currentTime + 0.9, 0.1);
}
