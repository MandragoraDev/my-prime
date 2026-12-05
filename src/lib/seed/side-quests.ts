import { RARITY_META } from "@/lib/constants";
import type { Attribute, QuestContext, Rarity, SideQuest } from "@/types/db";

/**
 * Catálogo base del Tablón de Side Quests: 7 misiones por atributo
 * (3 comunes, 3 raras, 1 épica) repartidas entre contextos.
 *
 * Ids deterministas, igual que en `exercises.ts`: NO reordenes ni reutilices
 * números; añade al final y sube `SEED_VERSION` en `src/lib/db/seed.ts`.
 */

export type SideQuestSeed = Pick<
  SideQuest,
  "id" | "title" | "description" | "attribute" | "rarity" | "context" | "xp_reward"
>;

function q(
  n: number,
  attribute: Attribute,
  rarity: Rarity,
  context: QuestContext,
  title: string,
  description: string,
): SideQuestSeed {
  return {
    id: `5e000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    title,
    description,
    attribute,
    rarity,
    context,
    xp_reward: RARITY_META[rarity].xp,
  };
}

export const SIDE_QUEST_SEED: readonly SideQuestSeed[] = [
  // STR — Fuerza
  q(1, "STR", "common", "gym_day", "Serie extra", "Añade una serie efectiva extra al último ejercicio de tu rutina de hoy."),
  q(2, "STR", "common", "home", "Flexiones exprés", "Haz 3 series de flexiones dejando 1–2 repeticiones en reserva."),
  q(3, "STR", "common", "any", "Agarre de hierro", "Acumula 2 minutos colgado de una barra (dead hang), en las series que necesites."),
  q(4, "STR", "rare", "gym_day", "Superar la marca", "Supera en peso o repeticiones tu última marca en el primer ejercicio de la rutina."),
  q(5, "STR", "rare", "home", "Centurión", "Completa 100 sentadillas con peso corporal a lo largo del día."),
  q(6, "STR", "rare", "gym_day", "Tempo controlado", "Haz todas las series efectivas de un ejercicio con 3 segundos de fase excéntrica."),
  q(7, "STR", "epic", "gym_day", "Golpe Crítico", "Consigue un nuevo PR (1RM estimado) en cualquier ejercicio hoy."),

  // AGI — Agilidad
  q(8, "AGI", "common", "any", "Paseo de exploración", "Camina 20 minutos seguidos al aire libre."),
  q(9, "AGI", "common", "home", "Bisagras sueltas", "Dedica 10 minutos a movilidad de cadera, tobillos y columna torácica."),
  q(10, "AGI", "common", "gym_day", "Calentamiento de élite", "Haz 5 minutos de movilidad dinámica antes del primer ejercicio."),
  q(11, "AGI", "rare", "any", "Diez mil pasos", "Llega a 10.000 pasos hoy."),
  q(12, "AGI", "rare", "home", "Saltador", "Completa 5 rondas de 1 minuto de comba (o saltos en el sitio) con 30 s de descanso."),
  q(13, "AGI", "rare", "gym_day", "Finisher de cardio", "Termina el entreno con 10 minutos de cardio: bici, remo o cinta inclinada."),
  q(14, "AGI", "epic", "any", "Explorador incansable", "Acumula 60 minutos de caminata, trote o bici hoy."),

  // INT — Intelecto
  q(15, "INT", "common", "any", "Pergaminos antiguos", "Lee 10 páginas de un libro de no ficción."),
  q(16, "INT", "common", "home", "Bitácora del aventurero", "Escribe 5 minutos en tu diario: qué hiciste hoy y qué aprendiste."),
  q(17, "INT", "common", "any", "Concepto nuevo", "Aprende un concepto nuevo y explícalo en tres frases, en voz alta o por escrito."),
  q(18, "INT", "rare", "home", "Estudio profundo", "Estudia o practica una habilidad 45 minutos seguidos con el móvil en otra habitación."),
  q(19, "INT", "rare", "any", "Políglota", "Practica un idioma durante 20 minutos."),
  q(20, "INT", "rare", "gym_day", "Analista de combate", "Revisa tu progreso en un ejercicio y deja una nota técnica para el próximo entreno."),
  q(21, "INT", "epic", "home", "Maestro del enfoque", "Completa dos bloques de 50 minutos de trabajo profundo sin redes sociales."),

  // STA — Aguante
  q(22, "STA", "common", "any", "Poción matutina", "Bebe 500 ml de agua antes de las 10:00."),
  q(23, "STA", "common", "home", "Ración de verdes", "Incluye una porción de verduras en dos comidas de hoy."),
  q(24, "STA", "common", "gym_day", "Combustible post-batalla", "Toma 30 g o más de proteína en las 2 horas siguientes al entreno."),
  q(25, "STA", "rare", "any", "Sin azúcar añadido", "Pasa el día sin bebidas azucaradas ni dulces."),
  q(26, "STA", "rare", "home", "Descanso del guerrero", "Acuéstate antes de las 23:00 y duerme 7 horas o más."),
  q(27, "STA", "rare", "any", "Meta proteica", "Alcanza tu objetivo diario de proteína (aprox. 1,6–2 g por kg de peso)."),
  q(28, "STA", "epic", "any", "Templo sagrado", "Día impecable: 3 L de agua, cero ultraprocesados y 8 horas de sueño."),

  // WIL — Disciplina
  q(29, "WIL", "common", "any", "Temple de hielo", "Termina la ducha con 30 segundos de agua fría."),
  q(30, "WIL", "common", "home", "Orden en la base", "Dedica 10 minutos a ordenar tu habitación o tu espacio de trabajo."),
  q(31, "WIL", "common", "any", "Respiración consciente", "Medita o haz respiración consciente durante 5 minutos."),
  q(32, "WIL", "rare", "any", "Ayuno digital", "Pasa 2 horas seguidas sin redes sociales antes de las 22:00."),
  q(33, "WIL", "rare", "gym_day", "Concentración de monje", "Completa el entreno sin abrir redes sociales entre series."),
  q(34, "WIL", "rare", "home", "La tarea temida", "Termina esa tarea que llevas días posponiendo."),
  q(35, "WIL", "epic", "any", "Voluntad de hierro", "Pasa el día entero sin redes sociales de entretenimiento."),
];
