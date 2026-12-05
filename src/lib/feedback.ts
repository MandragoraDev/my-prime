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

/** Dos notas cortas y suaves (fin del descanso). */
export function playChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();

  const notes = [880, 1318.5];
  notes.forEach((frequency, i) => {
    const start = ctx.currentTime + i * 0.18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.34);
  });
}
