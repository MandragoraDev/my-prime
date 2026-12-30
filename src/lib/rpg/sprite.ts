/*
 * Personaje en pixel art (original, dibujado en código). Rejilla de 24×34
 * (las filas −2 y −1 son aire para cimeras y sombreros):
 * se pintan las piezas por capas (capa, piernas, torso, brazos, cabeza, pelo,
 * casco, armas, escudo) y al final se añade un contorno automático de 1 px.
 *
 * Cada clase (ver classes.ts) tiene su equipo; el nivel lo mejora:
 * capa y hombreras (5), arma y casco mejores con remates dorados (10) y
 * equipo legendario con destellos (20).
 */

export const SPRITE_WIDTH = 24;
/** Primera fila: hay dos por encima de la 0. */
export const SPRITE_TOP = -2;
export const SPRITE_HEIGHT = 34;
const SPRITE_BOTTOM = SPRITE_TOP + SPRITE_HEIGHT;
/** Encuadre de busto (cabeza y hombros) para retratos pequeños. */
export const BUST_VIEWBOX = "2 -2 20 20";
/** Desde esta fila el sprite queda quieto (piernas): lo de arriba "respira". */
const FEET_ROW = 21;

export interface SpriteRun {
  x: number;
  y: number;
  w: number;
  color: string;
}

export interface HeroSprite {
  /** Cuerpo, cabeza y armas: se animan con la respiración. */
  body: SpriteRun[];
  /** Piernas y pies. */
  feet: SpriteRun[];
  /** Párpados (parpadeo); vacío si el casco tapa los ojos. */
  lids: SpriteRun[];
  /** Sombra en el suelo, semitransparente. */
  shadow: SpriteRun[];
  /** Destellos del equipo legendario (nivel 20). */
  aura: SpriteRun[];
}

interface Ramp {
  light: string;
  base: string;
  shade: string;
}

const ramp = (light: string, base: string, shade: string): Ramp => ({ light, base, shade });

const OUTLINE = "#17120f";
const EYE = "#241914";
const SLIT = "#0f0c0a";
const GROUND = "rgba(0,0,0,0.38)";
const SKIN = ramp("#efcaa6", "#dcae88", "#b78562");

const MAT = {
  bronze: ramp("#e8b981", "#c48f58", "#8c5c36"),
  iron: ramp("#dcd8cf", "#aaa59c", "#716d66"),
  steel: ramp("#858b95", "#5a5f68", "#363940"),
  gold: ramp("#f5d898", "#e0b45f", "#a97a2e"),
  leather: ramp("#b0835c", "#87603f", "#5c3d27"),
  darkLeather: ramp("#76604f", "#514035", "#33281f"),
  wood: ramp("#b98f63", "#8f6643", "#61432b"),
  linen: ramp("#f3ecdc", "#dad0b9", "#aca087"),
  wool: ramp("#d2bf9f", "#ab9773", "#7b6a4c"),
  terracotta: ramp("#d97a61", "#b0513e", "#7d3528"),
  laurel: ramp("#a0c784", "#6f9a58", "#4a6b3a"),
  plum: ramp("#b580b4", "#8a5389", "#5d335d"),
  slate: ramp("#82acd3", "#4f7fae", "#355a80"),
  charcoal: ramp("#64605a", "#43403b", "#2a2825"),
  frost: ramp("#e6f4fb", "#a4c3d3", "#6f93a6"),
  arcane: ramp("#f4e3ff", "#cda8ea", "#9470b4"),
  bone: ramp("#f6f0e4", "#ddd3c0", "#b3a78f"),
  dusk: ramp("#96909f", "#6b6675", "#494552"),
} satisfies Record<string, Ramp>;

const HAIR = {
  brown: ramp("#8f5f42", "#6b4330", "#4a2d20"),
  black: ramp("#544640", "#352c28", "#221c19"),
  blond: ramp("#efcd8a", "#cfa25a", "#9c7238"),
  white: ramp("#f4efe6", "#d6cfc2", "#a39b8c"),
  red: ramp("#c96d43", "#9a4529", "#6a2c1a"),
} satisfies Record<string, Ramp>;

// ---------------------------------------------------------------------------
// Lienzo
// ---------------------------------------------------------------------------

type Point = [number, number];

class PixelGrid {
  private readonly px: (string | null)[] = new Array<string | null>(SPRITE_WIDTH * SPRITE_HEIGHT).fill(null);

  get(x: number, y: number): string | null {
    if (x < 0 || y < SPRITE_TOP || x >= SPRITE_WIDTH || y >= SPRITE_BOTTOM) return null;
    return this.px[(y - SPRITE_TOP) * SPRITE_WIDTH + x];
  }

  set(x: number, y: number, color: string | null): void {
    if (x < 0 || y < SPRITE_TOP || x >= SPRITE_WIDTH || y >= SPRITE_BOTTOM) return;
    this.px[(y - SPRITE_TOP) * SPRITE_WIDTH + x] = color;
  }

  rect(x: number, y: number, w: number, h: number, color: string): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, color);
  }

  /** Línea horizontal de x1 a x2 (ambos incluidos). */
  hline(x1: number, x2: number, y: number, color: string): void {
    this.rect(x1, y, x2 - x1 + 1, 1, color);
  }

  /** Línea vertical de y1 a y2 (ambos incluidos). */
  vline(x: number, y1: number, y2: number, color: string): void {
    this.rect(x, y1, 1, y2 - y1 + 1, color);
  }

  points(color: string | null, ...pts: Point[]): void {
    for (const [x, y] of pts) this.set(x, y, color);
  }

  /** Contorno de 1 px alrededor de la silueta (vecinos en cruz). */
  outline(color: string): void {
    const add: Point[] = [];
    for (let y = SPRITE_TOP; y < SPRITE_BOTTOM; y++) {
      for (let x = 0; x < SPRITE_WIDTH; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
      }
    }
    this.points(color, ...add);
  }

  /** Tramos horizontales del mismo color, para pintar con pocos <rect>. */
  runs(fromY: number, toY: number): SpriteRun[] {
    const out: SpriteRun[] = [];
    for (let y = fromY; y <= toY; y++) {
      let x = 0;
      while (x < SPRITE_WIDTH) {
        const color = this.get(x, y);
        if (!color) {
          x++;
          continue;
        }
        let w = 1;
        while (x + w < SPRITE_WIDTH && this.get(x + w, y) === color) w++;
        out.push({ x, y, w, color });
        x += w;
      }
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// Equipo por clase
// ---------------------------------------------------------------------------

type Outfit = "tunic" | "plate" | "leather" | "robe" | "gi";
type HairStyle = "short" | "long" | "topknot" | "wild" | "none";
type Headgear =
  | "none"
  | "corinthian"
  | "galea"
  | "horned"
  | "hood"
  | "hood_mask"
  | "wizard"
  | "feathers"
  | "antlers"
  | "circlet"
  | "headband";
type Weapon = "none" | "stick" | "spear" | "gladius" | "axes" | "runeblade" | "mace" | "orb_staff" | "totem" | "leaf_staff" | "daggers" | "bow" | "bo";
type Offhand = "none" | "aspis" | "kite";

interface Kit {
  outfit: Outfit;
  hair: HairStyle;
  hairColor: Ramp;
  head: Headgear;
  weapon: Weapon;
  offhand: Offhand;
  /** Color principal de la ropa o armadura. */
  main: Ramp;
  /** Tabardo, fajín, cimera… */
  accent: Ramp;
  /** Remates (bordes, cinturón, guarda); dorados desde el nivel 10. */
  trim: Ramp;
  pants: Ramp;
  boots: Ramp;
  cape: Ramp;
  /** Color de los destellos y filos legendarios. */
  glow: Ramp;
}

const KITS: Record<string, Kit> = {
  // Aventurero: túnica de lana y bastón de caminante.
  novice: {
    outfit: "tunic", hair: "short", hairColor: HAIR.brown, head: "none", weapon: "stick", offhand: "none",
    main: MAT.wool, accent: MAT.terracotta, trim: MAT.leather, pants: MAT.leather, boots: MAT.darkLeather, cape: MAT.wool, glow: MAT.gold,
  },
  // Guerrero Protección: hoplita con coraza de lino, casco corintio, lanza y escudo de bronce.
  protection_warrior: {
    outfit: "plate", hair: "none", hairColor: HAIR.brown, head: "corinthian", weapon: "spear", offhand: "aspis",
    main: MAT.linen, accent: MAT.terracotta, trim: MAT.bronze, pants: MAT.bronze, boots: MAT.leather, cape: MAT.terracotta, glow: MAT.gold,
  },
  // Guerrero Armas: centurión con gálea de cimera transversal y gladius.
  arms_warrior: {
    outfit: "plate", hair: "none", hairColor: HAIR.black, head: "galea", weapon: "gladius", offhand: "none",
    main: MAT.iron, accent: MAT.terracotta, trim: MAT.bronze, pants: MAT.leather, boots: MAT.darkLeather, cape: MAT.terracotta, glow: MAT.terracotta,
  },
  // Guerrero Furia: melena salvaje, cinta y dos hachas.
  fury_warrior: {
    outfit: "leather", hair: "wild", hairColor: HAIR.red, head: "headband", weapon: "axes", offhand: "none",
    main: MAT.leather, accent: MAT.terracotta, trim: MAT.iron, pants: MAT.darkLeather, boots: MAT.darkLeather, cape: MAT.charcoal, glow: MAT.terracotta,
  },
  // Caballero de la Muerte: placas oscuras, yelmo con cuernos y hoja rúnica.
  death_knight: {
    outfit: "plate", hair: "none", hairColor: HAIR.white, head: "horned", weapon: "runeblade", offhand: "none",
    main: MAT.steel, accent: MAT.plum, trim: MAT.frost, pants: MAT.steel, boots: MAT.steel, cape: MAT.plum, glow: MAT.frost,
  },
  // Paladín: armadura clara, tabardo de lino, maza y escudo con sol.
  paladin: {
    outfit: "plate", hair: "short", hairColor: HAIR.blond, head: "circlet", weapon: "mace", offhand: "kite",
    main: MAT.iron, accent: MAT.linen, trim: MAT.gold, pants: MAT.iron, boots: MAT.leather, cape: MAT.linen, glow: MAT.gold,
  },
  // Mago Arcano: túnica ciruela, sombrero y bastón con orbe.
  arcane_mage: {
    outfit: "robe", hair: "long", hairColor: HAIR.white, head: "wizard", weapon: "orb_staff", offhand: "none",
    main: MAT.plum, accent: MAT.slate, trim: MAT.gold, pants: MAT.plum, boots: MAT.darkLeather, cape: MAT.slate, glow: MAT.arcane,
  },
  // Pícaro Estratega: capucha gris malva, pañuelo terracota y dos dagas.
  strategist_rogue: {
    outfit: "leather", hair: "none", hairColor: HAIR.black, head: "hood_mask", weapon: "daggers", offhand: "none",
    main: MAT.leather, accent: MAT.terracotta, trim: MAT.iron, pants: MAT.dusk, boots: MAT.darkLeather, cape: MAT.dusk, glow: MAT.laurel,
  },
  // Cazador de Bestias: capucha laurel, arco y carcaj.
  beast_hunter: {
    outfit: "leather", hair: "short", hairColor: HAIR.brown, head: "hood", weapon: "bow", offhand: "none",
    main: MAT.leather, accent: MAT.laurel, trim: MAT.bronze, pants: MAT.darkLeather, boots: MAT.leather, cape: MAT.laurel, glow: MAT.laurel,
  },
  // Monje Viajero del Viento: moño, kimono de lino, cuentas al pecho y bastón largo.
  windwalker_monk: {
    outfit: "gi", hair: "topknot", hairColor: HAIR.black, head: "none", weapon: "bo", offhand: "none",
    main: MAT.linen, accent: MAT.laurel, trim: MAT.leather, pants: MAT.linen, boots: MAT.leather, cape: MAT.slate, glow: MAT.frost,
  },
  // Chamán Restauración: túnica pizarra, plumas y bastón tótem.
  restoration_shaman: {
    outfit: "robe", hair: "long", hairColor: HAIR.black, head: "feathers", weapon: "totem", offhand: "none",
    main: MAT.slate, accent: MAT.terracotta, trim: MAT.bone, pants: MAT.slate, boots: MAT.leather, cape: MAT.terracotta, glow: MAT.frost,
  },
  // Druida del Equilibrio: astas, túnica laurel y bastón con hojas.
  balance_druid: {
    outfit: "robe", hair: "long", hairColor: HAIR.brown, head: "antlers", weapon: "leaf_staff", offhand: "none",
    main: MAT.laurel, accent: MAT.leather, trim: MAT.bronze, pants: MAT.laurel, boots: MAT.leather, cape: MAT.leather, glow: MAT.arcane,
  },
};

export type GearTier = 0 | 1 | 2 | 3;

/** Mejora del equipo por nivel: 0 recluta, 1 veterano (5), 2 héroe (10), 3 leyenda (20). */
export function gearTier(level: number): GearTier {
  if (level >= 20) return 3;
  if (level >= 10) return 2;
  if (level >= 5) return 1;
  return 0;
}

export const GEAR_TIER_LABEL: Record<GearTier, { name: string; next: string | null }> = {
  0: { name: "Recluta", next: "Capa y hombreras en el nivel 5" },
  1: { name: "Veterano", next: "Mejor arma y casco en el nivel 10" },
  2: { name: "Héroe", next: "Equipo legendario en el nivel 20" },
  3: { name: "Leyenda", next: null },
};

/** Piezas que cambian por completo al subir de equipo. */
const TIER_KITS: Record<string, Partial<Record<1 | 2 | 3, Partial<Kit>>>> = {
  novice: { 1: { head: "headband", cape: MAT.terracotta }, 2: { weapon: "gladius" }, 3: { head: "circlet" } },
  windwalker_monk: { 2: { head: "headband" } },
};

function kitFor(classId: string, tier: GearTier): Kit {
  let kit: Kit = KITS[classId] ?? KITS.novice;
  for (const t of [1, 2, 3] as const) if (tier >= t) kit = { ...kit, ...TIER_KITS[classId]?.[t] };
  return tier >= 2 && kit.trim !== MAT.frost ? { ...kit, trim: MAT.gold } : kit;
}

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

function drawCape(g: PixelGrid, c: Ramp, trim: Ramp, tier: GearTier) {
  g.rect(6, 13, 12, 3, c.shade);
  g.rect(5, 16, 14, 12, c.base);
  g.vline(5, 16, 27, c.light);
  g.vline(18, 16, 27, c.shade);
  g.vline(11, 21, 27, c.shade);
  g.hline(5, 18, 27, tier >= 2 ? trim.base : c.shade);
  if (tier >= 3) {
    // Capa legendaria: más ancha y ribeteada
    g.vline(4, 18, 27, trim.shade);
    g.vline(19, 18, 27, trim.shade);
    g.hline(4, 19, 27, trim.base);
  }
}

/** Hombreras: aparecen en el nivel 5 y crecen en el 10 y el 20. */
function drawPauldrons(g: PixelGrid, kit: Kit, tier: GearTier) {
  if (tier === 0) return;
  const byOutfit: Record<Outfit, Ramp> = {
    plate: kit.main,
    leather: MAT.bone,
    robe: kit.accent,
    gi: kit.accent,
    tunic: MAT.leather,
  };
  const m = byOutfit[kit.outfit];
  g.rect(5, 13, 4, 2, m.base);
  g.rect(15, 13, 4, 2, m.base);
  g.vline(18, 13, 14, m.shade);
  g.points(m.light, [5, 13], [6, 13]);
  g.hline(5, 8, 15, kit.trim.base);
  g.hline(15, 18, 15, kit.trim.base);
  if (tier >= 2) {
    g.rect(4, 13, 1, 3, m.light);
    g.rect(19, 13, 1, 3, m.shade);
    g.hline(4, 8, 16, kit.trim.base);
    g.hline(15, 19, 16, kit.trim.base);
    g.hline(5, 8, 15, m.base);
    g.hline(15, 18, 15, m.base);
  }
  if (tier >= 3) {
    g.points(kit.glow.light, [6, 14], [17, 14]);
    g.points(kit.trim.light, [4, 12], [19, 12]);
  }
}

function drawLegs(g: PixelGrid, pants: Ramp) {
  g.rect(8, 21, 3, 5, pants.base);
  g.vline(10, 21, 25, pants.shade);
  g.rect(13, 21, 3, 5, pants.base);
  g.vline(15, 21, 25, pants.shade);
}

function drawBoots(g: PixelGrid, boots: Ramp) {
  g.rect(7, 26, 4, 2, boots.base);
  g.hline(7, 10, 27, boots.shade);
  g.rect(13, 26, 4, 2, boots.base);
  g.hline(13, 16, 27, boots.shade);
  g.points(boots.light, [8, 26], [14, 26]);
}

function drawTorso(g: PixelGrid, m: Ramp) {
  g.rect(8, 13, 8, 8, m.base);
  g.vline(15, 13, 20, m.shade);
}

/** Brazos: manga hasta `sleeveTo`, antebrazo y manos. Brazo izquierdo x6–7, derecho x16–17. */
function drawArms(g: PixelGrid, sleeve: Ramp, sleeveTo: number, forearm: Ramp, hand: Ramp) {
  for (const [x, edge] of [
    [6, 7],
    [16, 17],
  ] as const) {
    g.rect(x, 13, 2, 7, forearm.base);
    g.vline(edge, 13, 19, forearm.shade);
    g.rect(x, 13, 2, sleeveTo - 12, sleeve.base);
    g.vline(edge, 13, sleeveTo, sleeve.shade);
    g.rect(x, 20, 2, 2, hand.base);
    g.set(edge, 21, hand.shade);
  }
}

function drawOutfit(g: PixelGrid, kit: Kit) {
  const { main, accent, trim, pants, boots } = kit;
  switch (kit.outfit) {
    case "tunic": {
      drawLegs(g, pants);
      drawBoots(g, boots);
      drawTorso(g, main);
      g.points(SKIN.base, [11, 13], [12, 13]);
      g.set(12, 14, SKIN.shade);
      g.hline(8, 15, 19, trim.shade);
      g.points(MAT.iron.base, [11, 19], [12, 19]);
      g.rect(8, 20, 8, 2, main.base);
      g.hline(8, 15, 21, main.shade);
      drawArms(g, main, 15, SKIN, SKIN);
      break;
    }
    case "plate": {
      drawLegs(g, pants);
      g.points(pants.light, [8, 22], [13, 22]);
      drawBoots(g, boots);
      drawTorso(g, main);
      g.points(main.light, [9, 14], [10, 14], [9, 15]);
      g.hline(9, 14, 17, main.shade);
      g.hline(8, 15, 19, trim.base);
      g.points(trim.light, [11, 19], [12, 19]);
      // Faldar (pteruges / tabardo)
      g.rect(8, 20, 8, 2, accent.base);
      g.hline(8, 15, 21, accent.shade);
      g.points(accent.shade, [10, 20], [13, 20]);
      drawArms(g, main, 19, main, main);
      g.points(main.shade, [6, 21], [16, 21]);
      // Hombreras
      g.rect(5, 13, 4, 3, main.base);
      g.hline(5, 8, 15, trim.base);
      g.points(main.light, [5, 13], [6, 13]);
      g.rect(15, 13, 4, 3, main.base);
      g.hline(15, 18, 15, trim.base);
      g.vline(18, 13, 14, main.shade);
      break;
    }
    case "leather": {
      drawLegs(g, pants);
      drawBoots(g, boots);
      drawTorso(g, main);
      g.points(main.shade, [9, 13], [10, 14], [11, 15], [12, 16], [13, 17], [14, 18]);
      g.points(main.light, [8, 14], [9, 15]);
      g.hline(8, 15, 19, MAT.darkLeather.shade);
      g.set(11, 19, trim.base);
      g.hline(8, 15, 20, main.base);
      g.set(15, 20, main.shade);
      drawArms(g, main, 19, main, MAT.darkLeather);
      break;
    }
    case "robe": {
      drawTorso(g, main);
      g.rect(8, 20, 8, 7, main.base);
      g.rect(7, 23, 10, 4, main.base);
      g.vline(15, 20, 22, main.shade);
      g.vline(16, 23, 26, main.shade);
      g.vline(11, 14, 25, accent.base);
      g.vline(12, 14, 25, accent.shade);
      g.points(SKIN.base, [11, 13], [12, 13]);
      g.points(trim.base, [10, 13], [13, 13]);
      g.hline(8, 15, 19, trim.base);
      g.hline(7, 16, 26, trim.base);
      g.points(boots.shade, [8, 27], [9, 27], [10, 27], [13, 27], [14, 27], [15, 27]);
      drawArms(g, main, 19, main, SKIN);
      // Mangas acampanadas
      g.rect(5, 17, 3, 3, main.base);
      g.hline(5, 7, 19, trim.base);
      g.rect(16, 17, 3, 3, main.base);
      g.vline(18, 17, 18, main.shade);
      g.hline(16, 18, 19, trim.base);
      break;
    }
    case "gi": {
      drawLegs(g, pants);
      g.rect(7, 26, 4, 1, SKIN.base);
      g.rect(13, 26, 4, 1, SKIN.base);
      g.hline(7, 10, 27, boots.base);
      g.hline(13, 16, 27, boots.base);
      drawTorso(g, main);
      g.points(SKIN.base, [11, 13], [12, 13], [12, 14]);
      g.points(main.shade, [10, 13], [11, 14], [12, 15], [13, 16], [14, 17]);
      g.rect(8, 19, 8, 2, accent.base);
      g.hline(8, 15, 20, accent.shade);
      g.points(accent.shade, [13, 21], [14, 21], [14, 22]);
      // Collar de cuentas
      g.points(MAT.wood.base, [9, 13], [9, 15], [11, 17], [13, 16], [14, 14]);
      g.points(MAT.wood.light, [9, 14], [10, 16], [12, 17], [14, 15]);
      // Rodilleras de tela
      g.hline(8, 10, 24, accent.base);
      g.hline(13, 15, 24, accent.base);
      drawArms(g, main, 15, SKIN, MAT.bone);
      break;
    }
  }
}

function drawHead(g: PixelGrid) {
  g.rect(7, 3, 10, 10, SKIN.base);
  g.points(null, [7, 3], [16, 3], [7, 12], [16, 12]);
  g.vline(16, 4, 11, SKIN.shade);
  g.hline(8, 15, 12, SKIN.shade);
  g.points(SKIN.base, [6, 8]);
  g.points(SKIN.shade, [6, 9], [17, 8], [17, 9]);
  g.rect(10, 8, 1, 2, EYE);
  g.rect(13, 8, 1, 2, EYE);
}

function clearEars(g: PixelGrid) {
  g.points(null, [6, 8], [6, 9], [17, 8], [17, 9]);
}

function drawHair(g: PixelGrid, style: HairStyle, h: Ramp) {
  if (style === "none") return;
  if (style === "topknot") {
    g.rect(10, 0, 4, 2, h.base);
    g.set(10, 0, h.light);
    g.hline(11, 12, 2, h.shade);
    g.points(h.shade, [7, 6], [16, 6]);
    return;
  }
  // Base corta (todas las demás la usan)
  g.hline(8, 15, 2, h.base);
  g.rect(7, 3, 10, 3, h.base);
  g.points(h.base, [7, 6], [8, 6], [10, 6], [11, 6], [15, 6], [16, 6], [7, 7], [16, 7]);
  g.points(h.light, [9, 3], [10, 3], [8, 4]);
  g.points(h.shade, [13, 5], [14, 5], [16, 5], [16, 6], [16, 7]);
  if (style === "long") {
    g.rect(6, 6, 2, 8, h.base);
    g.rect(16, 6, 2, 8, h.shade);
    g.vline(6, 7, 13, h.light);
  }
  if (style === "wild") {
    g.points(h.base, [8, 1], [10, 0], [10, 1], [12, 1], [13, 0], [13, 1], [15, 1]);
    g.rect(6, 5, 2, 6, h.base);
    g.rect(16, 5, 2, 6, h.shade);
    g.points(h.light, [10, 0], [6, 6]);
  }
}

function drawHeadgear(g: PixelGrid, kit: Kit, tier: GearTier) {
  const { trim, accent, main } = kit;
  switch (kit.head) {
    case "none":
      return;
    case "corinthian": {
      const m = MAT.bronze;
      clearEars(g);
      g.hline(8, 15, 2, m.base);
      g.rect(7, 3, 10, 10, m.base);
      g.points(null, [7, 12], [16, 12]);
      g.vline(16, 3, 11, m.shade);
      g.points(m.light, [8, 3], [9, 3], [8, 4], [8, 5]);
      // Abertura en T: ojos y rendija bajo la nariz
      g.rect(9, 8, 2, 2, SKIN.shade);
      g.rect(13, 8, 2, 2, SKIN.shade);
      g.rect(10, 8, 1, 2, EYE);
      g.rect(13, 8, 1, 2, EYE);
      g.hline(8, 15, 7, m.shade);
      g.rect(11, 11, 2, 2, SKIN.shade);
      g.rect(11, 7, 2, 4, m.base);
      g.set(11, 7, m.light);
      g.vline(12, 8, 10, m.shade);
      // Cimera
      g.rect(10, 0, 4, 2, accent.base);
      g.hline(10, 13, 1, accent.shade);
      g.set(10, 0, accent.light);
      if (tier >= 1) {
        g.rect(8, 0, 8, 2, accent.base);
        g.hline(8, 15, 1, accent.shade);
        g.points(accent.light, [8, 0], [9, 0]);
      }
      if (tier >= 2) {
        g.rect(7, -1, 10, 2, accent.base);
        g.points(accent.light, [7, -1], [8, -1], [9, -1]);
        g.hline(8, 15, 2, trim.base);
        g.hline(8, 15, 7, trim.shade);
      }
      if (tier >= 3) {
        g.vline(7, 3, 11, trim.base);
        g.vline(11, 3, 9, trim.light);
      }
      return;
    }
    case "galea": {
      clearEars(g);
      g.hline(8, 15, 2, main.base);
      g.rect(7, 3, 10, 4, main.base);
      g.hline(7, 16, 6, trim.base);
      g.points(main.light, [8, 3], [9, 3], [8, 4]);
      g.vline(16, 3, 5, main.shade);
      g.rect(7, 7, 2, 5, main.base);
      g.rect(15, 7, 2, 5, main.shade);
      g.set(7, 7, main.light);
      // Cimera transversal de centurión
      g.rect(5, 0, 14, 2, accent.base);
      g.hline(5, 18, 1, accent.shade);
      g.points(accent.light, [6, 0], [7, 0], [8, 0]);
      if (tier >= 2) {
        g.hline(6, 17, -1, accent.base);
        g.points(accent.light, [7, -1], [8, -1]);
        g.points(trim.base, [7, 7], [8, 7], [15, 7], [16, 7]);
      }
      if (tier >= 3) {
        g.points(accent.shade, [8, 0], [11, 0], [14, 0], [17, 0]);
        g.points(trim.light, [11, 4], [12, 4], [11, 5], [12, 5]);
        g.vline(8, 7, 11, trim.base);
        g.vline(15, 7, 11, trim.base);
      }
      return;
    }
    case "horned": {
      clearEars(g);
      g.hline(8, 15, 2, main.base);
      g.rect(7, 3, 10, 10, main.base);
      g.points(null, [7, 12], [16, 12]);
      g.vline(16, 3, 11, main.shade);
      g.points(main.light, [8, 3], [9, 3], [8, 4]);
      g.hline(9, 14, 8, SLIT);
      g.points(MAT.frost.light, [10, 8], [13, 8]);
      g.points(main.shade, [10, 10], [10, 11], [12, 10], [12, 11], [14, 10], [14, 11]);
      g.points(MAT.bone.base, [6, 6], [5, 5], [4, 4], [4, 3], [4, 2], [5, 1]);
      g.points(MAT.bone.shade, [17, 6], [18, 5], [19, 4], [19, 3], [19, 2], [18, 1]);
      if (tier >= 1) g.points(trim.base, [11, 3], [12, 3], [11, 4], [12, 4]);
      if (tier >= 2) {
        // Cuernos más largos y gruesos
        g.points(MAT.bone.light, [5, 0], [6, -1], [5, 4], [5, 3]);
        g.points(MAT.bone.shade, [18, 0], [17, -1], [18, 4], [18, 3]);
        g.hline(8, 15, 6, trim.shade);
      }
      if (tier >= 3) {
        // Corona de hielo
        g.points(trim.light, [8, 1], [11, 0], [12, 0], [15, 1]);
        g.points(trim.base, [8, 2], [9, 2], [11, 1], [12, 1], [11, 2], [12, 2], [14, 2], [15, 2]);
        g.hline(9, 14, 8, trim.light);
      }
      return;
    }
    case "hood":
    case "hood_mask": {
      const masked = kit.head === "hood_mask";
      const c = masked ? MAT.dusk : accent;
      clearEars(g);
      g.hline(10, 13, 0, c.base);
      g.hline(8, 15, 1, c.base);
      g.hline(7, 16, 2, c.base);
      g.rect(6, 3, 12, 3, c.base);
      g.rect(6, 6, 2, 8, c.base);
      g.rect(16, 6, 2, 8, c.shade);
      g.hline(8, 15, 6, c.shade);
      g.points(c.light, [9, 1], [8, 2], [7, 3], [6, 4]);
      g.rect(6, 13, 12, 2, c.base);
      g.hline(6, 17, 14, c.shade);
      if (kit.head === "hood_mask") {
        g.rect(8, 10, 8, 3, accent.base);
        g.hline(8, 15, 12, accent.shade);
        g.points(accent.light, [8, 10], [9, 10]);
      }
      if (tier >= 1) g.points(trim.base, [11, 14], [12, 14]);
      if (tier >= 2) {
        g.hline(8, 15, 6, trim.base);
        g.vline(7, 7, 12, trim.shade);
        g.vline(16, 7, 12, trim.shade);
        // Pluma del cazador
        if (!masked) g.points(MAT.bone.light, [16, 1], [17, 0], [17, 1], [18, -1], [18, 0]);
      }
      if (tier >= 3) {
        g.points(kit.glow.light, [11, 5], [12, 5]);
        g.points(kit.glow.base, [11, 4], [12, 4]);
        g.points(trim.light, [11, 14], [12, 14]);
      }
      return;
    }
    case "wizard": {
      g.hline(5, 18, 5, main.base);
      g.hline(6, 17, 6, main.shade);
      g.hline(8, 15, 4, trim.base);
      g.hline(9, 14, 3, main.base);
      g.hline(10, 13, 2, main.base);
      g.hline(11, 13, 1, main.base);
      g.points(main.base, [13, 0], [14, 0]);
      g.points(main.light, [9, 3], [10, 2], [11, 1]);
      g.points(main.shade, [14, 3], [13, 2]);
      if (tier >= 2) {
        // Copa más alta, con estrellas
        g.hline(10, 14, 1, main.base);
        g.hline(11, 14, 0, main.base);
        g.points(main.base, [13, -1], [14, -1], [15, -1]);
        g.points(main.light, [10, 1], [11, 0]);
        g.hline(4, 19, 5, main.base);
        g.points(trim.light, [12, 2], [6, 5], [17, 5]);
      }
      if (tier >= 3) {
        g.hline(4, 19, 6, trim.base);
        g.points(kit.glow.light, [15, -1], [12, 1], [10, 3], [14, 3]);
      }
      return;
    }
    case "feathers": {
      g.hline(7, 16, 5, MAT.leather.base);
      g.points(accent.base, [9, 5], [14, 5]);
      g.vline(14, 0, 4, MAT.bone.base);
      g.set(14, 0, accent.base);
      g.vline(16, 1, 4, MAT.bone.shade);
      g.set(16, 1, accent.shade);
      if (tier >= 1) {
        g.vline(12, -1, 4, MAT.bone.light);
        g.set(12, -1, main.light);
      }
      if (tier >= 2) {
        g.vline(10, 0, 4, MAT.bone.base);
        g.set(10, 0, accent.base);
        g.vline(8, 1, 4, MAT.bone.shade);
        g.set(8, 1, main.light);
        g.hline(7, 16, 5, trim.base);
      }
      if (tier >= 3) {
        g.points(kit.glow.light, [8, 1], [10, 0], [12, -1], [14, 0], [16, 1], [11, 5], [12, 5]);
        g.points(kit.glow.base, [8, 2], [10, 1], [12, 0], [14, 1], [16, 2]);
      }
      return;
    }
    case "antlers": {
      const w = MAT.wood;
      g.points(w.base, [8, 2], [7, 1], [6, 0], [6, 2], [5, 2], [4, 1]);
      g.points(w.shade, [15, 2], [16, 1], [17, 0], [17, 2], [18, 2], [19, 1]);
      g.hline(7, 16, 4, MAT.laurel.base);
      g.points(MAT.laurel.light, [8, 4], [11, 4], [14, 4]);
      if (tier >= 2) {
        g.points(w.base, [6, 1], [5, 0], [5, -1], [8, 0], [8, 1], [8, -1]);
        g.points(w.shade, [17, 1], [18, 0], [18, -1], [15, 0], [15, 1], [15, -1]);
        g.points(trim.light, [11, 3], [12, 3]);
      }
      if (tier >= 3) {
        g.points(kit.glow.light, [5, -1], [8, -1], [15, -1], [18, -1], [11, 3], [12, 3]);
        g.points(kit.glow.base, [11, 2], [12, 2]);
      }
      return;
    }
    case "circlet": {
      g.hline(7, 16, 5, trim.base);
      g.points(trim.light, [8, 5]);
      g.points(MAT.slate.base, [11, 5], [12, 5]);
      if (tier >= 2) {
        // Corona
        g.points(trim.base, [7, 4], [9, 4], [11, 4], [12, 4], [14, 4], [16, 4], [11, 3], [12, 3]);
        g.points(trim.light, [7, 4], [11, 3]);
      }
      if (tier >= 3 && kit.outfit === "plate") {
        // Halo del paladín
        g.hline(8, 15, -1, trim.light);
        g.points(trim.base, [7, 0], [16, 0]);
      }
      return;
    }
    case "headband": {
      g.hline(7, 16, 5, accent.base);
      g.points(accent.shade, [17, 6], [18, 7]);
      if (tier >= 2) g.points(trim.light, [11, 5], [12, 5]);
      if (tier >= 2 && kit.hair === "wild") {
        // Pintura de guerra
        g.points(accent.base, [9, 10], [10, 10], [13, 10], [14, 10], [9, 11], [14, 11]);
      }
      if (tier >= 3) {
        g.hline(7, 16, 5, trim.base);
        g.points(kit.glow.light, [11, 5], [12, 5]);
      }
      return;
    }
  }
}

/** Puño del arma principal (lado izquierdo del dibujo). */
function fistLeft(g: PixelGrid, c: string) {
  g.rect(5, 20, 3, 2, c);
}

function fistRight(g: PixelGrid, c: string, width = 3) {
  g.rect(16, 20, width, 2, c);
}

function handColor(kit: Kit): string {
  if (kit.outfit === "plate") return kit.main.base;
  if (kit.outfit === "leather") return MAT.darkLeather.base;
  if (kit.outfit === "gi") return MAT.bone.base;
  return SKIN.base;
}

function drawWeapon(g: PixelGrid, kit: Kit, tier: GearTier) {
  const hand = handColor(kit);
  const { trim, glow } = kit;
  const w = MAT.wood;
  // Filo: hierro hasta el nivel 20, después el brillo de la clase.
  const edge = tier >= 3 ? glow.light : MAT.iron.light;
  switch (kit.weapon) {
    case "none":
      return;
    case "stick": {
      g.vline(5, 9, 27, w.base);
      g.rect(4, 7, 2, 2, w.light);
      g.set(5, 8, w.base);
      fistLeft(g, hand);
      return;
    }
    case "bo": {
      g.vline(5, 3, 28, w.base);
      const cap = tier >= 2 ? trim : MAT.leather;
      g.vline(5, 3, 5, cap.base);
      g.vline(5, 26, 28, cap.base);
      g.set(5, 3, cap.light);
      if (tier >= 2) g.points(kit.accent.base, [4, 6], [4, 7], [3, 8]);
      if (tier >= 3) g.points(glow.light, [4, 3], [6, 3], [5, 2], [4, 28], [6, 28]);
      fistLeft(g, hand);
      return;
    }
    case "spear": {
      g.vline(5, 4, 28, w.base);
      g.set(5, 0, MAT.iron.light);
      g.rect(4, 1, 3, 2, MAT.iron.base);
      g.set(4, 1, MAT.iron.light);
      g.set(5, 3, MAT.iron.shade);
      if (tier >= 2) {
        g.rect(4, 0, 3, 3, MAT.iron.base);
        g.points(edge, [5, -1], [4, 0], [4, 1], [3, 2]);
        g.set(7, 2, MAT.iron.base);
        g.hline(4, 6, 4, trim.base);
      }
      if (tier >= 3) {
        g.points(edge, [5, 0], [5, 1], [5, 2]);
        g.points(kit.accent.base, [4, 5], [3, 6], [4, 6], [3, 7]);
      }
      fistLeft(g, hand);
      return;
    }
    case "gladius": {
      g.set(5, 10, MAT.iron.light);
      g.vline(4, 11, 18, MAT.iron.light);
      g.vline(5, 11, 18, MAT.iron.base);
      if (tier >= 2) {
        // Espada larga
        g.vline(4, 6, 18, edge);
        g.vline(5, 5, 18, MAT.iron.base);
        g.points(trim.base, [2, 19], [7, 19]);
      }
      if (tier >= 3) {
        g.vline(3, 7, 18, edge);
        g.vline(4, 5, 18, MAT.iron.light);
        g.vline(5, 4, 18, glow.base);
      }
      g.hline(3, 6, 19, trim.base);
      fistLeft(g, hand);
      g.set(5, 22, trim.base);
      return;
    }
    case "axes": {
      // Mango y hoja en media luna, a la altura de los brazos.
      for (const [x, inner, outer, mid] of [
        [5, 4, 2, 3],
        [18, 19, 21, 20],
      ] as const) {
        g.vline(x, 12, 23, w.base);
        g.vline(inner, 13, 17, MAT.iron.base);
        g.vline(mid, 12, 18, MAT.iron.base);
        g.vline(outer, 13, 17, MAT.iron.light);
        g.set(inner, 15, MAT.iron.shade);
        if (tier >= 2) {
          const tip = outer < x ? outer - 1 : outer + 1;
          g.vline(outer, 11, 19, MAT.iron.base);
          g.vline(tip, 12, 18, edge);
          g.set(x, 11, trim.base);
        }
        if (tier >= 3) g.points(glow.base, [mid, 14], [mid, 15], [mid, 16], [outer, 11], [outer, 19]);
      }
      fistLeft(g, hand);
      fistRight(g, hand);
      return;
    }
    case "runeblade": {
      g.set(4, 2, MAT.steel.light);
      g.vline(4, 3, 18, MAT.steel.light);
      g.vline(5, 3, 18, MAT.steel.base);
      g.points(MAT.frost.base, [4, 6], [5, 9], [4, 12], [5, 15]);
      if (tier >= 2) {
        g.vline(3, 4, 18, MAT.steel.light);
        g.set(4, 1, MAT.steel.light);
        g.points(MAT.frost.light, [4, 5], [4, 7], [4, 10], [4, 13], [4, 16]);
      }
      if (tier >= 3) {
        g.vline(3, 3, 18, MAT.frost.base);
        g.vline(4, 2, 18, MAT.frost.light);
        g.points(MAT.frost.light, [2, 6], [2, 11]);
      }
      g.hline(2, 7, 19, MAT.steel.shade);
      g.points(MAT.steel.shade, [2, 18], [7, 18]);
      fistLeft(g, hand);
      g.points(MAT.frost.base, [5, 22]);
      return;
    }
    case "mace": {
      g.vline(5, 13, 23, w.base);
      g.rect(4, 10, 3, 3, MAT.iron.base);
      g.set(4, 10, MAT.iron.light);
      g.hline(4, 6, 12, trim.base);
      g.set(5, 9, MAT.iron.shade);
      if (tier >= 2) {
        const m = tier >= 3 ? MAT.gold : MAT.iron;
        g.rect(3, 8, 5, 4, m.base);
        g.points(m.light, [3, 8], [4, 8], [3, 9]);
        g.points(m.shade, [7, 11], [6, 11], [7, 10]);
        g.hline(4, 6, 7, trim.base);
        g.hline(4, 6, 12, trim.base);
      }
      if (tier >= 3) g.points(glow.light, [5, 6], [5, 9], [5, 10]);
      fistLeft(g, hand);
      return;
    }
    case "orb_staff": {
      g.vline(5, 5, 28, w.base);
      g.points(w.base, [4, 5], [6, 5]);
      g.rect(4, 2, 3, 3, MAT.arcane.base);
      g.set(4, 2, MAT.arcane.light);
      g.set(5, 3, MAT.arcane.light);
      g.set(6, 4, MAT.arcane.shade);
      if (tier >= 2) {
        g.rect(3, 1, 4, 4, MAT.arcane.base);
        g.points(MAT.arcane.light, [3, 1], [4, 1], [3, 2], [4, 2]);
        g.points(MAT.arcane.shade, [6, 4], [5, 4]);
        g.points(trim.base, [2, 4], [2, 5], [3, 5], [4, 5], [6, 5], [7, 5], [7, 4]);
      }
      if (tier >= 3) g.points(MAT.arcane.light, [2, 0], [5, 0], [5, 3], [2, 2], [4, 0]);
      fistLeft(g, hand);
      return;
    }
    case "totem": {
      g.vline(5, 5, 28, w.base);
      g.rect(4, 1, 3, 4, w.light);
      g.points(EYE, [4, 2], [6, 2]);
      g.set(5, 4, w.shade);
      g.vline(3, 3, 5, MAT.bone.base);
      g.set(3, 5, kit.accent.base);
      if (tier >= 2) {
        g.rect(3, 0, 4, 5, w.light);
        g.points(EYE, [4, 2], [6, 2]);
        g.hline(3, 6, 0, trim.base);
        g.hline(3, 6, 4, trim.base);
        g.vline(2, 2, 6, MAT.bone.base);
        g.set(2, 6, kit.accent.base);
        g.points(MAT.bone.base, [3, 6], [3, 7]);
        g.set(3, 8, kit.accent.base);
      }
      if (tier >= 3) g.points(glow.light, [4, 2], [6, 2], [4, -1], [5, -1], [5, 9], [5, 12], [5, 15]);
      fistLeft(g, hand);
      return;
    }
    case "leaf_staff": {
      g.vline(5, 4, 28, w.base);
      g.points(w.base, [4, 3], [4, 2], [5, 1], [6, 1], [7, 2]);
      g.points(MAT.laurel.base, [3, 1], [3, 3], [6, 3], [7, 0]);
      g.points(MAT.laurel.light, [3, 2], [8, 1]);
      if (tier >= 2) {
        // Media luna
        g.points(trim.base, [3, 0], [2, 1], [2, 2], [2, 3], [3, 4], [4, 4]);
        g.points(trim.light, [4, 0], [2, 2]);
        g.points(kit.main.light, [4, 7], [6, 9], [4, 11]);
      }
      if (tier >= 3) g.points(glow.light, [4, 2], [5, 2], [4, 3], [3, 2], [5, 3], [2, 2]);
      fistLeft(g, hand);
      return;
    }
    case "daggers": {
      fistLeft(g, hand);
      fistRight(g, hand);
      g.hline(4, 6, 22, trim.shade);
      g.vline(5, 23, 25, MAT.iron.light);
      g.hline(17, 19, 22, trim.shade);
      g.vline(18, 23, 25, MAT.iron.light);
      if (tier >= 1) {
        g.set(5, 26, MAT.iron.light);
        g.set(18, 26, MAT.iron.light);
      }
      if (tier >= 2) {
        g.vline(4, 23, 26, edge);
        g.vline(19, 23, 26, edge);
        g.points(MAT.iron.base, [5, 27], [18, 27]);
        g.points(trim.base, [3, 22], [20, 22]);
      }
      if (tier >= 3) {
        g.vline(5, 23, 28, glow.base);
        g.vline(18, 23, 28, glow.base);
      }
      return;
    }
    case "bow": {
      g.points(w.base, [18, 11], [19, 12], [19, 13], [19, 27], [19, 28], [18, 29]);
      g.vline(20, 14, 26, w.base);
      g.set(20, 14, w.light);
      g.vline(18, 12, 28, tier >= 3 ? glow.light : MAT.bone.shade);
      if (tier >= 2) {
        // Palas largas y curvas con puntas doradas
        g.points(w.base, [18, 9], [19, 10], [20, 11], [21, 12], [21, 27], [20, 28]);
        g.vline(21, 13, 26, w.base);
        g.vline(20, 14, 26, w.shade);
        g.points(trim.base, [18, 9], [19, 10], [18, 29], [19, 28], [21, 19], [21, 20], [21, 21]);
      }
      if (tier >= 3) g.points(glow.base, [21, 14], [21, 16], [21, 24], [21, 26]);
      fistRight(g, hand, 4);
      return;
    }
  }
}

/** Piezas que van detrás del cuerpo (carcaj). */
function drawBackItems(g: PixelGrid, kit: Kit) {
  if (kit.weapon !== "bow") return;
  g.rect(3, 9, 2, 6, MAT.leather.base);
  g.vline(4, 9, 14, MAT.leather.shade);
  g.points(MAT.bone.base, [3, 7], [4, 8]);
  g.points(kit.accent.base, [4, 7], [3, 8]);
}

function drawOffhand(g: PixelGrid, kit: Kit, gold: boolean) {
  if (kit.offhand === "aspis") {
    const m = MAT.bronze;
    const rim = gold ? MAT.gold.base : m.shade;
    const disc: [number, number, number][] = [
      [12, 16, 20],
      [13, 15, 21],
      [14, 14, 22],
      [15, 14, 22],
      [16, 14, 22],
      [17, 14, 22],
      [18, 14, 22],
      [19, 14, 22],
      [20, 15, 21],
      [21, 16, 20],
    ];
    for (const [y, x1, x2] of disc) g.hline(x1, x2, y, rim);
    for (const [y, x1, x2] of disc.slice(1, -1)) g.hline(x1 + 1, x2 - 1, y, m.base);
    g.points(m.light, [16, 14], [16, 15], [17, 13], [15, 16]);
    if (gold) g.points(MAT.gold.light, [18, 12], [14, 17], [18, 21], [22, 17]);
    // Lambda
    g.points(kit.accent.base, [18, 15], [17, 16], [19, 16], [16, 17], [20, 17], [16, 18], [20, 18]);
  }
  if (kit.offhand === "kite") {
    const rim = MAT.gold.base;
    const rows: [number, number, number][] = [
      [12, 15, 21],
      [13, 15, 21],
      [14, 15, 21],
      [15, 15, 21],
      [16, 15, 21],
      [17, 15, 21],
      [18, 15, 21],
      [19, 16, 20],
      [20, 16, 20],
      [21, 17, 19],
      [22, 18, 18],
    ];
    for (const [y, x1, x2] of rows) g.hline(x1, x2, y, rim);
    for (const [y, x1, x2] of rows.slice(1, -2)) g.hline(x1 + 1, x2 - 1, y, MAT.linen.base);
    g.vline(20, 13, 18, MAT.linen.shade);
    g.rect(17, 15, 3, 3, MAT.gold.base);
    g.set(18, 16, MAT.gold.light);
    g.points(MAT.gold.shade, [18, 14], [18, 18], [16, 16], [20, 16]);
  }
}

// ---------------------------------------------------------------------------
// Composición
// ---------------------------------------------------------------------------

/** Sprite del personaje para una clase (id de classes.ts) y un nivel. */
export function buildHeroSprite(classId: string, level: number): HeroSprite {
  const tier = gearTier(level);
  const kit = kitFor(classId, tier);

  const g = new PixelGrid();
  if (tier >= 1) drawCape(g, kit.cape, kit.trim, tier);
  drawBackItems(g, kit);
  drawOutfit(g, kit);
  drawPauldrons(g, kit, tier);
  drawHead(g);
  drawHair(g, kit.hair, kit.hairColor);
  drawHeadgear(g, kit, tier);
  drawWeapon(g, kit, tier);
  drawOffhand(g, kit, tier >= 2);
  g.outline(OUTLINE);

  // Parpadeo: el párpado toma el color de la piel junto al ojo.
  const lids: SpriteRun[] = [];
  const left = g.get(9, 8);
  const right = g.get(14, 8);
  if (g.get(10, 8) === EYE && g.get(13, 8) === EYE && left && right && left !== EYE && right !== EYE) {
    lids.push({ x: 10, y: 8, w: 1, color: left }, { x: 13, y: 8, w: 1, color: right });
  }

  const body = g.runs(SPRITE_TOP, FEET_ROW - 1);
  const feet = g.runs(FEET_ROW, SPRITE_BOTTOM - 1);

  const shadow = new PixelGrid();
  for (const [y, x1, x2] of [
    [28, 5, 18],
    [29, 6, 17],
  ] as const) {
    for (let x = x1; x <= x2; x++) if (!g.get(x, y)) shadow.set(x, y, GROUND);
  }

  const aura = new PixelGrid();
  if (tier >= 3) {
    const sparks: Point[] = [[1, 4], [0, 10], [1, 17], [0, 24], [22, 3], [23, 9], [22, 25], [3, 30], [20, 30]];
    sparks.forEach(([x, y], i) => {
      if (!g.get(x, y)) aura.set(x, y, i % 2 ? kit.glow.base : kit.glow.light);
    });
  }

  return { body, feet, lids, shadow: shadow.runs(28, 29), aura: aura.runs(SPRITE_TOP, SPRITE_BOTTOM - 1) };
}
