"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ATTRIBUTES, ATTRIBUTE_META } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { haptic } from "@/lib/feedback";
import { SEEN_LEVELS_KEY, levelMapFromLedger, type LevelMap } from "@/lib/rpg/levels";
import type { Attribute } from "@/types/db";

type Levels = LevelMap;

interface LevelUpEvent {
  character: number | null;
  attributes: { attribute: Attribute; level: number }[];
}

const SEEN_KEY = SEEN_LEVELS_KEY;

function parseLevels(value: unknown): Levels | null {
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as Levels;
  } catch {
    return null;
  }
}

/**
 * Vigila los niveles (personaje y atributos) y celebra cada subida con una
 * animación a pantalla completa. Los niveles ya vistos se guardan en `meta`
 * para no repetir la celebración al recargar.
 */
export function LevelUpWatcher() {
  const levels = useLiveQuery(async (): Promise<Levels> => levelMapFromLedger(await db.xp_ledger.toArray()));
  const [event, setEvent] = useState<LevelUpEvent | null>(null);

  useEffect(() => {
    if (!levels) return;
    let cancelled = false;
    void (async () => {
      const previous = parseLevels((await db.meta.get(SEEN_KEY))?.value);
      await db.meta.put({ key: SEEN_KEY, value: JSON.stringify(levels) });
      if (!previous || cancelled) return;
      const attributes = ATTRIBUTES.filter((a) => levels[a] > (previous[a] ?? 1)).map((a) => ({
        attribute: a,
        level: levels[a],
      }));
      const character = levels.CHAR > (previous.CHAR ?? 1) ? levels.CHAR : null;
      if (character || attributes.length > 0) {
        setEvent({ character, attributes });
        haptic("levelUp");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [levels]);

  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => setEvent(null), 3800);
    return () => clearTimeout(timer);
  }, [event]);

  return (
    <AnimatePresence>
      {event && (
        <motion.button
          type="button"
          aria-live="assertive"
          onClick={() => setEvent(null)}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-hud-bg/80 px-6 text-center backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 140, damping: 20 }}
            className="relative"
          >
            <motion.div
              aria-hidden
              className="absolute -inset-16 rounded-full bg-[radial-gradient(circle,rgba(227,182,103,0.18),transparent_65%)]"
              animate={{ scale: [0.8, 1.15, 1], opacity: [0, 1, 0.7] }}
              transition={{ duration: 1.2 }}
            />
            <p className="relative font-mono text-xs uppercase tracking-[0.4em] text-xp">¡Subes de nivel!</p>
            {event.character && (
              <p className="relative mt-2 bg-gradient-to-b from-xp-light to-xp-deep bg-clip-text font-display text-6xl font-bold text-transparent">
                Nivel {event.character}
              </p>
            )}
          </motion.div>
          <motion.ul
            className="mt-6 space-y-2"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.12, delayChildren: 0.35 } } }}
          >
            {event.attributes.map(({ attribute, level }) => (
              <motion.li
                key={attribute}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0 } }}
                className="flex items-center justify-center gap-2 text-sm"
              >
                <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: ATTRIBUTE_META[attribute].color }} />
                {ATTRIBUTE_META[attribute].label} sube a <span className="font-mono font-semibold">Nv {level}</span>
              </motion.li>
            ))}
          </motion.ul>
          <p className="mt-8 text-xs text-hud-dim">Toca para continuar</p>
        </motion.button>
      )}
    </AnimatePresence>
  );
}
