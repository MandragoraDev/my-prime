"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo, useState } from "react";
import { useToday } from "@/hooks/use-clock";
import { MUSCLE_GROUP_META, MUSCLE_IDLE, MUSCLE_RAMP, MUSCLE_SILHOUETTE, THEME } from "@/lib/constants";
import { db } from "@/lib/db/dexie";
import { DAY_MS } from "@/lib/dates";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MuscleGroup } from "@/types/db";

/**
 * Mapa corporal muscular (SVG propio). Colorea en una rampa cálida de un solo
 * tono (validada para el fondo oscuro) los grupos trabajados en los últimos
 * días: 1 punto por serie efectiva como músculo principal, 0,5 como secundario.
 */

const WINDOW_DAYS = 5;
const SILHOUETTE = MUSCLE_SILHOUETTE;

type Shape =
  | { kind: "path"; d: string }
  | { kind: "rect"; x: number; y: number; w: number; h: number; rx?: number }
  | { kind: "circle"; cx: number; cy: number; r: number }
  | { kind: "ellipse"; cx: number; cy: number; rx: number; ry: number };

/** Refleja un path absoluto (solo pares x,y) respecto al eje central x = 60. */
function mirrorPath(d: string): string {
  let isX = true;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => {
    const out = isX ? String(120 - Number(n)) : n;
    isX = !isX;
    return out;
  });
}

function mirror(shape: Shape): Shape {
  switch (shape.kind) {
    case "path":
      return { kind: "path", d: mirrorPath(shape.d) };
    case "rect":
      return { ...shape, x: 120 - shape.x - shape.w };
    case "circle":
      return { ...shape, cx: 120 - shape.cx };
    case "ellipse":
      return { ...shape, cx: 120 - shape.cx };
  }
}

const both = (shape: Shape): Shape[] => [shape, mirror(shape)];
const path = (d: string): Shape => ({ kind: "path", d });

const HEAD: Shape[] = [
  { kind: "circle", cx: 60, cy: 19, r: 11 },
  path("M55 29 L65 29 L66 37 L54 37 Z"),
  ...both({ kind: "circle", cx: 27, cy: 121, r: 4.5 }),
  ...both({ kind: "ellipse", cx: 48, cy: 238, rx: 6, ry: 3.5 }),
];

interface Figure {
  label: string;
  silhouette: Shape[];
  muscles: [MuscleGroup, Shape[]][];
}

const SHOULDER = path("M44 41 Q34 40 30 50 Q29 57 32 61 L41 53 Z");
const UPPER_ARM = path("M31 62 Q27 72 29 82 L35 83 Q38 73 39 63 L35 58 Z");
const FOREARM = path("M29 85 Q24 98 26 115 L31 116 Q35 100 36 86 Z");

const FRONT: Figure = {
  label: "Frontal",
  silhouette: [
    ...HEAD,
    path("M45 104 L75 104 L73 116 L47 116 Z"),
    ...both({ kind: "circle", cx: 48, cy: 172, r: 4.5 }),
    ...both(path("M44 228 L52 228 L52 234 L44 234 Z")),
  ],
  muscles: [
    ["traps", [path("M54 35 Q60 33 66 35 L75 42 L45 42 Z")]],
    ["shoulders", both(SHOULDER)],
    ["chest", both(path("M59 43 L46 43 Q40 47 40 55 Q42 64 50 66 Q57 66 59 62 Z"))],
    ["biceps", both(UPPER_ARM)],
    ["forearms", both(FOREARM)],
    [
      "abs",
      [
        ...[67, 79, 91].flatMap((y) => both({ kind: "rect", x: 51.5, y, w: 8, h: 10.5, rx: 2.5 })),
        ...both(path("M42 66 L49 68 L50 103 L45 98 Q41 84 42 66 Z")),
      ],
    ],
    ["quads", both(path("M45 117 Q38 136 41 160 Q46 170 55 166 Q56 142 55 119 Z"))],
    ["adductors", both(path("M56 119 L59.5 120 L59 150 Q56 146 56 135 Z"))],
    ["calves", both(path("M43 179 Q39 200 44 227 L52 227 Q55 202 53 179 Z"))],
  ],
};

const BACK: Figure = {
  label: "Posterior",
  silhouette: [...HEAD, ...both(path("M45 215 L53 215 L52 233 L46 233 Z"))],
  muscles: [
    ["traps", [path("M52 33 Q60 30 68 33 L77 42 L65 46 L60 64 L55 46 L43 42 Z")]],
    ["rear_delts", both(SHOULDER)],
    ["upper_back", both(path("M44 45 L55 47 L59 64 L47 70 Q42 58 44 45 Z"))],
    ["lats", both(path("M41 56 Q36 76 46 98 Q53 94 56 86 L48 72 Z"))],
    ["lower_back", [path("M53 84 L67 84 L69 103 L51 103 Z")]],
    ["triceps", both(UPPER_ARM)],
    ["forearms", both(FOREARM)],
    ["glutes", both(path("M46 105 Q41 120 48 130 Q57 132 59.5 120 L59.5 105 Z"))],
    ["hamstrings", both(path("M44 133 Q40 152 44 169 L56 169 Q58 150 57 134 Z"))],
    ["calves", both(path("M43 177 Q37 195 45 214 L53 214 Q57 195 53 177 Z"))],
  ],
};

function renderShape(shape: Shape, key: number) {
  switch (shape.kind) {
    case "path":
      return <path key={key} d={shape.d} />;
    case "rect":
      return <rect key={key} x={shape.x} y={shape.y} width={shape.w} height={shape.h} rx={shape.rx} />;
    case "circle":
      return <circle key={key} cx={shape.cx} cy={shape.cy} r={shape.r} />;
    case "ellipse":
      return <ellipse key={key} cx={shape.cx} cy={shape.cy} rx={shape.rx} ry={shape.ry} />;
  }
}

/** Puntos de trabajo → nivel 0–4. */
function levelOf(points: number): number {
  if (points <= 0) return 0;
  if (points < 3) return 1;
  if (points < 6) return 2;
  if (points < 10) return 3;
  return 4;
}

const fillFor = (points: number) => {
  const level = levelOf(points);
  return level === 0 ? MUSCLE_IDLE : MUSCLE_RAMP[level - 1];
};

export function MuscleMap() {
  const today = useToday();
  const work = useLiveQuery(async () => {
    if (!today) return undefined;
    const since = new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString();
    const sessions = await db.workout_sessions.where("started_at").aboveOrEqual(since).filter((s) => !s.deleted_at).toArray();
    const points = new Map<MuscleGroup, number>();
    for (const session of sessions) {
      const sets = await db.workout_sets
        .where("session_id")
        .equals(session.id)
        .filter((s) => !s.deleted_at && !!s.completed_at && s.set_type === "working")
        .toArray();
      for (const set of sets) {
        const exercise = await db.exercises.get(set.exercise_id);
        if (!exercise) continue;
        points.set(exercise.muscle_group, (points.get(exercise.muscle_group) ?? 0) + 1);
        for (const secondary of exercise.secondary_muscles) {
          points.set(secondary, (points.get(secondary) ?? 0) + 0.5);
        }
      }
    }
    return points;
  }, [today]);

  const [selected, setSelected] = useState<MuscleGroup | null>(null);
  const ranked = useMemo(
    () => [...(work ?? new Map<MuscleGroup, number>()).entries()].sort((a, b) => b[1] - a[1]),
    [work],
  );

  const pointsOf = (m: MuscleGroup) => work?.get(m) ?? 0;

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {[FRONT, BACK].map((figure) => (
          <figure key={figure.label} className="flex flex-col items-center">
            <svg viewBox="0 0 120 245" className="h-64 w-auto" role="group" aria-label={`Vista ${figure.label.toLowerCase()}`}>
              <g fill={SILHOUETTE}>{figure.silhouette.map(renderShape)}</g>
              {figure.muscles.map(([muscle, shapes]) => {
                const points = pointsOf(muscle);
                const label = `${MUSCLE_GROUP_META[muscle].label}: ${formatNumber(points, 1)} series`;
                return (
                  <g
                    key={muscle}
                    role="button"
                    tabIndex={0}
                    aria-label={label}
                    aria-pressed={selected === muscle}
                    fill={fillFor(points)}
                    stroke={selected === muscle ? THEME.text : THEME.bg}
                    strokeWidth={selected === muscle ? 1.2 : 0.8}
                    className="cursor-pointer outline-none transition-[fill] duration-300 hover:brightness-125 focus-visible:brightness-125"
                    onClick={() => setSelected((s) => (s === muscle ? null : muscle))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelected((s) => (s === muscle ? null : muscle));
                      }
                    }}
                  >
                    <title>{label}</title>
                    {shapes.map(renderShape)}
                  </g>
                );
              })}
            </svg>
            <figcaption className="mt-1 font-mono text-[10px] uppercase tracking-widest text-hud-dim">{figure.label}</figcaption>
          </figure>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="min-h-5 text-sm" aria-live="polite">
          {selected ? (
            <>
              <span className="font-medium">{MUSCLE_GROUP_META[selected].label}</span>
              <span className="text-hud-muted"> · {formatNumber(pointsOf(selected), 1)} series en {WINDOW_DAYS} días</span>
            </>
          ) : (
            <span className="text-hud-dim">Toca un músculo para ver el detalle</span>
          )}
        </p>
        <div className="flex shrink-0 items-center gap-1 text-[10px] text-hud-dim" aria-label="Escala: de menos a más series">
          <span>Menos</span>
          {[MUSCLE_IDLE, ...MUSCLE_RAMP].map((c) => (
            <span key={c} aria-hidden className="size-2.5 rounded-[3px]" style={{ backgroundColor: c }} />
          ))}
          <span>Más</span>
        </div>
      </div>

      {/* Vista de tabla: los mismos datos sin depender del color. */}
      {ranked.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Series por grupo muscular">
          {ranked.map(([muscle, points]) => (
            <li key={muscle}>
              <button
                type="button"
                onClick={() => setSelected(muscle)}
                className={cn(
                  "flex items-center gap-1.5 rounded-md border border-hud-border px-2 py-1 text-xs",
                  selected === muscle && "border-hud-accent/60",
                )}
              >
                <span aria-hidden className="size-2 rounded-[3px]" style={{ backgroundColor: fillFor(points) }} />
                {MUSCLE_GROUP_META[muscle].label}
                <span className="font-mono tabular-nums text-hud-muted">{formatNumber(points, 1)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        work && <p className="mt-3 text-xs text-hud-dim">Sin series registradas en los últimos {WINDOW_DAYS} días.</p>
      )}
    </div>
  );
}
