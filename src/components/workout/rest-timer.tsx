"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { BellRing, SkipForward, TimerReset } from "lucide-react";
import { useEffect, useRef } from "react";
import { useNow } from "@/hooks/use-clock";
import { db } from "@/lib/db/dexie";
import { SOUND_KEY, haptic, playChime, soundEnabled } from "@/lib/feedback";
import { formatClock } from "@/lib/format";
import { REST_TIMER_KEY, adjustRestTimer, clearRestTimer, parseRestTimer } from "@/lib/gym/workout";
import { cn } from "@/lib/utils";

/**
 * Temporizador de descanso resiliente: solo guarda `rest_end_timestamp` y en
 * cada tic calcula lo que falta contra el reloj del sistema. Si la pantalla se
 * apaga o cambias de app, al volver muestra el tiempo real.
 */
export function RestTimerBar() {
  const timer = useLiveQuery(async () => parseRestTimer((await db.meta.get(REST_TIMER_KEY))?.value) ?? null);
  const now = useNow(250);
  const firedFor = useRef<number | null>(null);
  const sound = soundEnabled(useLiveQuery(async () => (await db.meta.get(SOUND_KEY))?.value ?? true));

  const remaining = timer && now !== null ? timer.endsAt - now : null;
  const finished = remaining !== null && remaining <= 0;
  const endsAt = timer?.endsAt ?? null;

  useEffect(() => {
    if (!finished || endsAt === null) return;
    if (firedFor.current !== endsAt) {
      firedFor.current = endsAt;
      // Solo suena si terminó ahora mismo (no al volver horas después).
      if (Date.now() - endsAt < 3000) {
        haptic("timer");
        if (sound) playChime();
      }
    }
    const t = setTimeout(() => void clearRestTimer(), 4000);
    return () => clearTimeout(t);
  }, [finished, endsAt, sound]);

  const progress = timer && remaining !== null ? Math.max(0, Math.min(1, remaining / timer.durationMs)) : 0;

  return (
    <AnimatePresence>
      {timer && remaining !== null && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
          role="timer"
          aria-live="off"
        >
          <div
            className={cn(
              "relative mx-auto max-w-2xl overflow-hidden rounded-2xl border bg-hud-panel/95 shadow-2xl backdrop-blur",
              finished ? "border-buff/70" : "border-hud-accent/40",
            )}
          >
            <div
              className="absolute inset-x-0 top-0 h-1 origin-left bg-hud-accent transition-transform duration-200 ease-linear"
              style={{ transform: `scaleX(${progress})` }}
              aria-hidden
            />
            <div className="flex items-center gap-3 px-4 py-3">
              {finished ? (
                <>
                  <BellRing className="size-5 text-buff" aria-hidden />
                  <p className="flex-1 font-semibold text-buff" role="status">
                    ¡Descanso terminado! A por la siguiente serie
                  </p>
                </>
              ) : (
                <>
                  <div className="flex-1">
                    <p className="text-[11px] tracking-widest text-hud-dim uppercase">Descanso</p>
                    <p className="font-mono text-3xl leading-none font-semibold tabular-nums">{formatClock(remaining + 999)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void adjustRestTimer(-15)}
                    className="h-10 rounded-lg border border-hud-border px-3 font-mono text-sm hover:bg-hud-raised"
                    aria-label="Restar 15 segundos"
                  >
                    −15
                  </button>
                  <button
                    type="button"
                    onClick={() => void adjustRestTimer(15)}
                    className="h-10 rounded-lg border border-hud-border px-3 font-mono text-sm hover:bg-hud-raised"
                    aria-label="Sumar 15 segundos"
                  >
                    +15
                  </button>
                  <button
                    type="button"
                    onClick={() => void clearRestTimer()}
                    className="grid size-10 place-items-center rounded-lg bg-hud-accent/15 text-hud-accent hover:bg-hud-accent/25"
                    aria-label="Saltar descanso"
                  >
                    <SkipForward className="size-4" />
                  </button>
                </>
              )}
              {finished && (
                <button
                  type="button"
                  onClick={() => void clearRestTimer()}
                  className="grid size-10 place-items-center rounded-lg text-hud-dim hover:bg-hud-raised"
                  aria-label="Cerrar"
                >
                  <TimerReset className="size-4" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
