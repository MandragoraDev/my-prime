/**
 * Genera `supabase/seed.sql` a partir de los seeds en TypeScript, para que el
 * catálogo de IndexedDB y el de Supabase compartan contenido e ids.
 *
 * Uso: npm run db:seed-sql
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { EXERCISE_SEED } from "@/lib/seed/exercises";
import { SIDE_QUEST_SEED } from "@/lib/seed/side-quests";

type SqlValue = string | number | boolean | null | readonly string[];

function literal(value: SqlValue): string {
  if (value === null) return "null";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "string") return `'${value.replaceAll("'", "''")}'`;
  return value.length === 0 ? "'{}'::text[]" : `array[${value.map(literal).join(", ")}]::text[]`;
}

/** Filas de VALUES; `p_user_id` es el parámetro de la función generada. */
function valuesBlock(rows: readonly SqlValue[][]): string {
  return rows.map((row) => `    (${["p_user_id", ...row.map(literal)].join(", ")})`).join(",\n");
}

const exerciseRows = EXERCISE_SEED.map((e) => [
  e.id,
  e.name,
  e.muscle_group,
  e.secondary_muscles,
  e.equipment_type,
  e.weight_mode,
  e.image_url,
  false,
]);

const questRows = SIDE_QUEST_SEED.map((q) => [
  q.id,
  q.title,
  q.description,
  q.attribute,
  q.rarity,
  q.context,
  q.xp_reward,
]);

const sql = `-- =============================================================================
-- Prime · Personal OS — Catálogo base (${EXERCISE_SEED.length} ejercicios + ${SIDE_QUEST_SEED.length} side quests)
-- -----------------------------------------------------------------------------
-- GENERADO por \`npm run db:seed-sql\` desde src/lib/seed/*.ts. No lo edites a mano.
--
-- Ejecutar DESPUÉS de schema.sql. Define seed_default_catalog(uuid), que el
-- trigger de alta de usuario invoca automáticamente, y siembra a los usuarios
-- que ya existan. Idempotente (on conflict do nothing): no pisa tus ediciones.
--
-- Los ids son fijos (los mismos que usa IndexedDB) y se repiten en cada cuenta:
-- la clave es (user_id, id), así que cada usuario tiene su propia copia.
-- =============================================================================

create or replace function public.seed_default_catalog(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.exercises
    (user_id, id, name, muscle_group, secondary_muscles, equipment_type, weight_mode, image_url, is_custom)
  values
${valuesBlock(exerciseRows)}
  on conflict (user_id, id) do nothing;

  insert into public.side_quest_catalog
    (user_id, id, title, description, attribute, rarity, context, xp_reward)
  values
${valuesBlock(questRows)}
  on conflict (user_id, id) do nothing;
end;
$$;

-- Solo la invocan el trigger de alta y el SQL Editor, nunca la API pública.
revoke all on function public.seed_default_catalog(uuid) from public, anon, authenticated;

-- Siembra a los usuarios ya registrados.
select public.seed_default_catalog(id) from auth.users;
`;

// npm ejecuta los scripts desde la raíz del proyecto.
const outFile = resolve(process.cwd(), "supabase", "seed.sql");
writeFileSync(outFile, sql, "utf8");
console.log(
  `✓ ${outFile}\n  ${EXERCISE_SEED.length} ejercicios · ${SIDE_QUEST_SEED.length} side quests`,
);
