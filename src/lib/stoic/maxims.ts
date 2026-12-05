import { diffDays } from "@/lib/dates";
import type { ISODate } from "@/types/db";

export interface Maxim {
  text: string;
  author: string;
  source: string;
}

/**
 * Máximas estoicas (traducciones propias, fieles al sentido del original).
 * Solo citas con fuente conocida; nada de frases atribuidas sin origen.
 */
export const MAXIMS: Maxim[] = [
  { text: "Lo que obstaculiza la acción hace avanzar la acción. Lo que se interpone en el camino se convierte en el camino.", author: "Marco Aurelio", source: "Meditaciones V, 20" },
  { text: "No son las cosas las que nos perturban, sino nuestras opiniones sobre las cosas.", author: "Epicteto", source: "Enquiridión 5" },
  { text: "No es que tengamos poco tiempo, sino que perdemos mucho.", author: "Séneca", source: "Sobre la brevedad de la vida I" },
  { text: "De las cosas, unas dependen de nosotros y otras no.", author: "Epicteto", source: "Enquiridión 1" },
  { text: "No pierdas más tiempo discutiendo cómo debe ser un hombre bueno. Sé uno.", author: "Marco Aurelio", source: "Meditaciones X, 16" },
  { text: "Sufrimos más a menudo en la imaginación que en la realidad.", author: "Séneca", source: "Cartas a Lucilio 13" },
  { text: "Nada grande nace de repente, como tampoco un racimo de uvas o un higo.", author: "Epicteto", source: "Disertaciones I, 15" },
  { text: "Al amanecer, cuando te cueste levantarte, piensa: me levanto para hacer mi trabajo de ser humano.", author: "Marco Aurelio", source: "Meditaciones V, 1" },
  { text: "Mientras se aplaza, la vida pasa.", author: "Séneca", source: "Cartas a Lucilio 1" },
  { text: "Primero di qué quieres ser; después haz lo que tengas que hacer.", author: "Epicteto", source: "Disertaciones III, 23" },
  { text: "Muy poco se necesita para hacer feliz la vida.", author: "Marco Aurelio", source: "Meditaciones VII, 67" },
  { text: "Ningún viento es favorable para quien no sabe a qué puerto se dirige.", author: "Séneca", source: "Cartas a Lucilio 71" },
  { text: "Es imposible que alguien aprenda lo que cree que ya sabe.", author: "Epicteto", source: "Disertaciones II, 17" },
  { text: "Si no es correcto, no lo hagas; si no es verdad, no lo digas.", author: "Marco Aurelio", source: "Meditaciones XII, 17" },
  { text: "No es pobre el que tiene poco, sino el que desea más.", author: "Séneca", source: "Cartas a Lucilio 2" },
  { text: "Si haces algo bueno con esfuerzo, el esfuerzo pasa y el bien permanece.", author: "Musonio Rufo", source: "Fragmento 51" },
  { text: "Tal como sean tus pensamientos habituales, así será tu mente: el alma se tiñe de sus pensamientos.", author: "Marco Aurelio", source: "Meditaciones V, 16" },
  { text: "A veces, incluso vivir es un acto de valentía.", author: "Séneca", source: "Cartas a Lucilio 78" },
  { text: "Si quieres progresar, acepta parecer necio en las cosas externas.", author: "Epicteto", source: "Enquiridión 13" },
  { text: "La mejor manera de vengarse es no parecerse a quien te hizo daño.", author: "Marco Aurelio", source: "Meditaciones VI, 6" },
  { text: "Empieza ya a vivir, y cuenta cada día como una vida entera.", author: "Séneca", source: "Cartas a Lucilio 101" },
  { text: "Tenemos dos orejas y una sola boca para escuchar más y hablar menos.", author: "Zenón de Citio", source: "Diógenes Laercio VII, 23" },
  { text: "Haz cada acto de tu vida como si fuera el último.", author: "Marco Aurelio", source: "Meditaciones II, 5" },
  { text: "Mientras enseñamos, aprendemos.", author: "Séneca", source: "Cartas a Lucilio 7" },
  { text: "Mira dentro de ti: dentro está la fuente del bien, que siempre puede brotar si siempre cavas.", author: "Marco Aurelio", source: "Meditaciones VII, 59" },
  { text: "A nadie le llegó la sabiduría por casualidad.", author: "Séneca", source: "Cartas a Lucilio 76" },
  { text: "Nadie pierde otra vida que la que vive, ni vive otra que la que pierde.", author: "Marco Aurelio", source: "Meditaciones II, 14" },
  { text: "Si quieres ser buen lector, lee; si quieres escribir, escribe. Lo mismo con todo lo demás.", author: "Epicteto", source: "Disertaciones II, 18" },
  { text: "El universo es cambio; la vida, opinión.", author: "Marco Aurelio", source: "Meditaciones IV, 3" },
  { text: "Si no quieres ser irascible, no alimentes el hábito: cuenta los días en que no te enfadaste.", author: "Epicteto", source: "Disertaciones II, 18" },
];

/** Máxima del día: cambia cada día y es la misma en todos los dispositivos. */
export function maximOf(date: ISODate): Maxim {
  const n = diffDays(date, "2026-01-01");
  return MAXIMS[((n % MAXIMS.length) + MAXIMS.length) % MAXIMS.length];
}
