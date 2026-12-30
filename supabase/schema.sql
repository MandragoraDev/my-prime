-- =============================================================================
-- Prime · Personal OS — Esquema de base de datos (Supabase / PostgreSQL)
-- -----------------------------------------------------------------------------
-- Ejecutar en Supabase → SQL Editor, y después `supabase/seed.sql`.
-- Es idempotente: se puede volver a ejecutar sin perder datos.
--
-- Convenciones (todas las tablas):
--   id          uuid PK. El cliente genera los ids offline y los envía tal cual,
--               así IndexedDB (Dexie) y Postgres comparten la misma clave.
--               Excepción: exercises y side_quest_catalog usan (user_id, id),
--               porque los ids del catálogo base son iguales en todas las cuentas.
--   user_id     dueño de la fila; por defecto auth.uid(). RLS: solo el dueño.
--   created_at  momento real del evento (lo aporta el cliente si ocurrió offline).
--   updated_at  lo fija SIEMPRE el servidor (trigger) → cursor del pull de sync.
--   deleted_at  borrado lógico (tombstone) para propagar eliminaciones.
--
-- Las "enumeraciones" son text + CHECK (más fáciles de evolucionar que ENUM).
-- Los tipos TypeScript equivalentes viven en src/types/db.ts.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Funciones utilitarias
-- -----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- 1. profiles — hoja de personaje (caché de agregados del xp_ledger)
-- -----------------------------------------------------------------------------

create table if not exists public.profiles (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  username       text not null default 'Aventurero',
  avatar_url     text,
  total_xp       integer not null default 0 check (total_xp >= 0),
  level          integer not null default 1 check (level >= 1),
  current_class  text,
  str_xp         integer not null default 0 check (str_xp >= 0),
  agi_xp         integer not null default 0 check (agi_xp >= 0),
  int_xp         integer not null default 0 check (int_xp >= 0),
  sta_xp         integer not null default 0 check (sta_xp >= 0),
  wil_xp         integer not null default 0 check (wil_xp >= 0),
  birth_date     date check (birth_date between '1900-01-01' and '2100-01-01'),  -- memento mori (opcional)
  gym_enabled    boolean not null default true,  -- false: solo hábitos, el gym se oculta
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);


-- Bases creadas antes de existir la columna.
alter table public.profiles add column if not exists birth_date date
  check (birth_date between '1900-01-01' and '2100-01-01');
alter table public.profiles add column if not exists gym_enabled boolean not null default true;


-- -----------------------------------------------------------------------------
-- 2. exercises — catálogo (base sembrado + personalizados)
-- -----------------------------------------------------------------------------

create table if not exists public.exercises (
  id                 uuid not null default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name               text not null check (length(btrim(name)) > 0),
  muscle_group       text not null,
  secondary_muscles  text[] not null default '{}',
  equipment_type     text not null,
  weight_mode        text not null default 'total',
  image_url          text,
  pinned_notes       text,
  is_custom          boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint exercises_pkey primary key (user_id, id),
  constraint exercises_muscle_group_check check (muscle_group in (
    'chest', 'upper_back', 'lats', 'traps', 'lower_back', 'shoulders', 'rear_delts', 'biceps',
    'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors'
  )),
  constraint exercises_secondary_muscles_check check (secondary_muscles <@ array[
    'chest', 'upper_back', 'lats', 'traps', 'lower_back', 'shoulders', 'rear_delts', 'biceps',
    'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors'
  ]::text[]),
  constraint exercises_equipment_type_check check (
    equipment_type in ('barbell', 'dumbbell', 'machine', 'cable', 'bodyweight')
  ),
  constraint exercises_weight_mode_check check (weight_mode in ('total', 'per_hand'))
);


-- -----------------------------------------------------------------------------
-- 3. workout_templates — rutinas en cola rotativa (order_index, no días fijos)
-- -----------------------------------------------------------------------------

create table if not exists public.workout_templates (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (length(btrim(name)) > 0),
  description  text,
  order_index  integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);


-- -----------------------------------------------------------------------------
-- 4. template_exercises — ejercicios de cada rutina + parámetros de progresión
-- -----------------------------------------------------------------------------

create table if not exists public.template_exercises (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id       uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id       uuid not null,  -- FK (user_id, exercise_id), más abajo
  order_index       integer not null default 0,
  target_sets       smallint not null default 3 check (target_sets between 1 and 20),
  target_reps_min   smallint not null default 8 check (target_reps_min >= 1),
  target_reps_max   smallint not null default 12,
  weight_increment  numeric(5, 2) not null default 2.5 check (weight_increment > 0),
  rest_seconds      integer not null default 90 check (rest_seconds between 0 and 900),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  deleted_at        timestamptz,
  constraint template_exercises_reps_range_check check (target_reps_max >= target_reps_min)
);


-- -----------------------------------------------------------------------------
-- 5. workout_sessions — sesiones de entrenamiento
-- -----------------------------------------------------------------------------

create table if not exists public.workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id   uuid references public.workout_templates (id) on delete set null,
  name          text not null,
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  total_volume  numeric(12, 2) not null default 0 check (total_volume >= 0),
  notes         text,
  xp_earned     integer not null default 0 check (xp_earned >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  constraint workout_sessions_time_check check (finished_at is null or finished_at >= started_at)
);


-- -----------------------------------------------------------------------------
-- 6. workout_sets — series (las de calentamiento no cuentan para PR/progresión)
-- -----------------------------------------------------------------------------

create table if not exists public.workout_sets (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id     uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id    uuid not null,  -- FK (user_id, exercise_id), más abajo
  set_order      smallint not null check (set_order >= 1),
  set_type       text not null default 'working' check (set_type in ('working', 'warmup')),
  weight         numeric(6, 2) not null default 0 check (weight >= 0),
  reps           smallint not null default 0 check (reps >= 0),
  rir            smallint check (rir between 0 and 3),  -- 3 = "3+"
  estimated_1rm  numeric(7, 2),                          -- Epley: peso × (1 + reps / 30)
  is_pr          boolean not null default false,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);


-- -----------------------------------------------------------------------------
-- 7. habits — Main Quests
-- -----------------------------------------------------------------------------

create table if not exists public.habits (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name               text not null check (length(btrim(name)) > 0),
  type               text not null check (type in ('binary', 'quantitative', 'linked')),
  linked_event       text check (linked_event in ('on_workout_complete')),
  target_value       numeric(10, 2) check (target_value > 0),
  unit               text,
  quick_increments   numeric(10, 2)[] not null default '{}',
  time_of_day        text not null default 'any'
                       check (time_of_day in ('morning', 'afternoon', 'night', 'any')),
  frequency_type     text not null default 'daily'
                       check (frequency_type in ('daily', 'specific_days', 'x_per_week')),
  -- specific_days: {"days": [1,2,3,4,5]} (ISO, 1 = lunes) · x_per_week: {"times_per_week": 4}
  frequency_config   jsonb not null default '{}'::jsonb,
  attribute          text not null check (attribute in ('STR', 'AGI', 'INT', 'STA', 'WIL')),
  xp_reward          integer not null default 15 check (xp_reward >= 0),
  freezes_per_month  smallint not null default 2 check (freezes_per_month between 0 and 31),
  order_index        integer not null default 0,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint habits_quantitative_requires_target check (type <> 'quantitative' or target_value is not null),
  constraint habits_linked_requires_event check (type <> 'linked' or linked_event is not null)
);

-- Incrementos con decimales (p. ej. +0,5 km). Migra las bases creadas con integer[].
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'habits'
      and column_name = 'quick_increments' and udt_name = '_int4'
  ) then
    alter table public.habits alter column quick_increments drop default;
    alter table public.habits
      alter column quick_increments type numeric(10, 2)[] using quick_increments::numeric(10, 2)[];
    alter table public.habits alter column quick_increments set default '{}';
  end if;
end $$;


-- -----------------------------------------------------------------------------
-- 8. habit_logs — registro diario por hábito
-- -----------------------------------------------------------------------------

create table if not exists public.habit_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id       uuid not null references public.habits (id) on delete cascade,
  log_date       date not null,
  current_value  numeric(10, 2) not null default 0 check (current_value >= 0),
  completed      boolean not null default false,
  is_frozen      boolean not null default false,
  xp_earned      integer not null default 0 check (xp_earned >= 0),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);


-- -----------------------------------------------------------------------------
-- 9. side_quest_catalog — catálogo del Tablón de Misiones
-- -----------------------------------------------------------------------------

create table if not exists public.side_quest_catalog (
  id           uuid not null default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (length(btrim(title)) > 0),
  description  text not null default '',
  attribute    text not null check (attribute in ('STR', 'AGI', 'INT', 'STA', 'WIL')),
  rarity       text not null check (rarity in ('common', 'rare', 'epic')),
  context      text not null default 'any' check (context in ('gym_day', 'home', 'any')),
  xp_reward    integer not null check (xp_reward >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz,
  constraint side_quest_catalog_pkey primary key (user_id, id)
);


-- -----------------------------------------------------------------------------
-- 10. daily_side_quests — misiones asignadas cada día
-- -----------------------------------------------------------------------------

create table if not exists public.daily_side_quests (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  quest_id       uuid not null,  -- FK (user_id, quest_id), más abajo
  assigned_date  date not null,
  -- Hueco del generador: correctiva (atributo más débil), contextual o comodín.
  slot           text not null check (slot in ('corrective', 'contextual', 'wildcard')),
  completed      boolean not null default false,
  rerolled       boolean not null default false,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);


-- -----------------------------------------------------------------------------
-- 11. xp_ledger — libro mayor de XP (clases, buffs y debuffs se calculan aquí)
-- La XP nunca se resta: para revertir una entrada se marca deleted_at.
-- -----------------------------------------------------------------------------

create table if not exists public.xp_ledger (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  attribute    text not null check (attribute in ('STR', 'AGI', 'INT', 'STA', 'WIL')),
  amount       integer not null check (amount > 0),
  source_type  text not null check (source_type in ('workout', 'pr', 'habit', 'side_quest', 'bonus')),
  source_id    uuid,  -- polimórfico según source_type (sin FK)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);


-- -----------------------------------------------------------------------------
-- 12. body_weights — pesaje corporal (semanal). Uno por día y usuario: el
-- cliente actualiza el del mismo día en vez de duplicarlo.
-- -----------------------------------------------------------------------------

create table if not exists public.body_weights (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on  date not null,
  weight_kg    numeric(5, 2) not null check (weight_kg between 20 and 400),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);


-- -----------------------------------------------------------------------------
-- 13. journal_entries — diario estoico: intención (mañana) y examen (noche).
-- Una entrada por día y tipo; las respuestas van en jsonb por clave de pregunta.
-- -----------------------------------------------------------------------------

create table if not exists public.journal_entries (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date   date not null,
  kind         text not null check (kind in ('morning', 'evening')),
  answers      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);


-- -----------------------------------------------------------------------------
-- Catálogo por cuenta: cada usuario tiene su copia de los ejercicios y misiones
-- base. Migra las bases donde el id era único global (y el catálogo, del primer
-- usuario registrado).
-- -----------------------------------------------------------------------------

do $$
begin
  if (select cardinality(conkey) from pg_constraint
      where conrelid = 'public.exercises'::regclass and contype = 'p') = 1 then
    alter table public.template_exercises drop constraint if exists template_exercises_exercise_id_fkey;
    alter table public.workout_sets       drop constraint if exists workout_sets_exercise_id_fkey;
    alter table public.exercises drop constraint exercises_pkey, add constraint exercises_pkey primary key (user_id, id);

    -- Copia base para quien ya usaba el ejercicio de otra cuenta (sin sus notas privadas).
    insert into public.exercises
      (user_id, id, name, muscle_group, secondary_muscles, equipment_type, weight_mode, image_url, is_custom)
    select used.user_id, e.id, e.name, e.muscle_group, e.secondary_muscles, e.equipment_type, e.weight_mode, e.image_url, false
    from (
      select user_id, exercise_id from public.template_exercises
      union
      select user_id, exercise_id from public.workout_sets
    ) used
    join public.exercises e on e.id = used.exercise_id and e.user_id <> used.user_id and not e.is_custom
    on conflict (user_id, id) do nothing;
  end if;

  if (select cardinality(conkey) from pg_constraint
      where conrelid = 'public.side_quest_catalog'::regclass and contype = 'p') = 1 then
    alter table public.daily_side_quests drop constraint if exists daily_side_quests_quest_id_fkey;
    alter table public.side_quest_catalog
      drop constraint side_quest_catalog_pkey, add constraint side_quest_catalog_pkey primary key (user_id, id);

    insert into public.side_quest_catalog (user_id, id, title, description, attribute, rarity, context, xp_reward)
    select distinct d.user_id, q.id, q.title, q.description, q.attribute, q.rarity, q.context, q.xp_reward
    from public.daily_side_quests d
    join public.side_quest_catalog q on q.id = d.quest_id and q.user_id <> d.user_id
    on conflict (user_id, id) do nothing;
  end if;

  -- NO ACTION (y no RESTRICT) se comprueba al final de la sentencia: protege el
  -- historial y a la vez permite borrar una cuenta entera en cascada.
  if not exists (select 1 from pg_constraint where conname = 'template_exercises_exercise_fkey') then
    alter table public.template_exercises add constraint template_exercises_exercise_fkey
      foreign key (user_id, exercise_id) references public.exercises (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'workout_sets_exercise_fkey') then
    alter table public.workout_sets add constraint workout_sets_exercise_fkey
      foreign key (user_id, exercise_id) references public.exercises (user_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'daily_side_quests_quest_fkey') then
    alter table public.daily_side_quests add constraint daily_side_quests_quest_fkey
      foreign key (user_id, quest_id) references public.side_quest_catalog (user_id, id) on delete cascade;
  end if;
end;
$$;


-- -----------------------------------------------------------------------------
-- Índices de consulta (además de los de sync, creados en el bloque siguiente)
-- -----------------------------------------------------------------------------

create index if not exists template_exercises_template_order_idx on public.template_exercises (template_id, order_index);
create index if not exists template_exercises_exercise_idx       on public.template_exercises (exercise_id);
create index if not exists workout_sessions_user_started_idx     on public.workout_sessions (user_id, started_at desc);
create index if not exists workout_sessions_template_idx         on public.workout_sessions (template_id);
create index if not exists workout_sets_session_order_idx        on public.workout_sets (session_id, set_order);
create index if not exists workout_sets_exercise_completed_idx   on public.workout_sets (exercise_id, completed_at desc);
create index if not exists habit_logs_habit_date_idx             on public.habit_logs (habit_id, log_date);
create index if not exists habit_logs_user_date_idx              on public.habit_logs (user_id, log_date);
create index if not exists daily_side_quests_user_date_idx       on public.daily_side_quests (user_id, assigned_date);
create index if not exists daily_side_quests_quest_idx           on public.daily_side_quests (quest_id);
create index if not exists xp_ledger_user_created_idx            on public.xp_ledger (user_id, created_at);
create index if not exists xp_ledger_user_attribute_created_idx  on public.xp_ledger (user_id, attribute, created_at);
create index if not exists body_weights_user_measured_idx        on public.body_weights (user_id, measured_on);
create index if not exists journal_entries_user_date_idx         on public.journal_entries (user_id, entry_date);


-- -----------------------------------------------------------------------------
-- Para cada tabla: trigger de updated_at, índice de sync, permisos y RLS
-- -----------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'exercises', 'workout_templates', 'template_exercises', 'workout_sessions',
    'workout_sets', 'habits', 'habit_logs', 'side_quest_catalog', 'daily_side_quests', 'xp_ledger',
    'body_weights', 'journal_entries'
  ]
  loop
    -- updated_at lo gestiona el servidor (también en INSERT) → cursor fiable para el pull.
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before insert or update on public.%I '
      'for each row execute function public.set_updated_at()', t);

    -- Pull incremental: "filas de este usuario con updated_at > último cursor".
    execute format('create index if not exists %I on public.%I (user_id, updated_at)', t || '_user_updated_idx', t);

    -- Solo usuarios autenticados; el rol anónimo no tiene acceso.
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    -- RLS: cada usuario solo ve y modifica sus propias filas.
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t || '_owner_all', t);
  end loop;
end;
$$;


-- -----------------------------------------------------------------------------
-- Alta de usuario: crea el perfil y siembra el catálogo base
-- -----------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, username)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1), 'Aventurero')
  )
  on conflict (user_id) do nothing;

  -- seed_default_catalog() se define en seed.sql; si aún no existe, se omite sin fallar.
  if to_regprocedure('public.seed_default_catalog(uuid)') is not null then
    perform public.seed_default_catalog(new.id);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- Storage: imágenes de ejercicios personalizados
-- Ruta de cada archivo: exercise-images/<user_id>/<archivo>
-- Bucket público: las imágenes se sirven por URL pública; solo el dueño escribe.
-- -----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'exercise-images', 'exercise-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

drop policy if exists "exercise_images_owner_select" on storage.objects;
create policy "exercise_images_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'exercise-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "exercise_images_owner_insert" on storage.objects;
create policy "exercise_images_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'exercise-images' and (storage.foldername(name))[1] = (select auth.uid())::text
    -- Un token sigue vigente un rato tras borrar la cuenta: sin perfil ya no se sube nada.
    and exists (select 1 from public.profiles p where p.user_id = (select auth.uid()))
  );

drop policy if exists "exercise_images_owner_update" on storage.objects;
create policy "exercise_images_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'exercise-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "exercise_images_owner_delete" on storage.objects;
create policy "exercise_images_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'exercise-images' and (storage.foldername(name))[1] = (select auth.uid())::text);


-- -----------------------------------------------------------------------------
-- Borrar la propia cuenta (la llama la app: src/lib/sync/delete-account.ts)
-- -----------------------------------------------------------------------------

-- No recibe parámetros: solo puede borrar a quien la llama (auth.uid()). Exige
-- haber escrito la contraseña hace poco, para que no baste con un móvil
-- desbloqueado. Las filas de todas las tablas caen en cascada con el usuario.
-- Los archivos se borran antes desde la app con la API de Storage (por SQL
-- quedarían huérfanos); si queda alguno, la función se niega a continuar.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  amr jsonb := auth.jwt() -> 'amr';
  password_at bigint;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if jsonb_typeof(amr) = 'array' then
    select max((entry ->> 'timestamp')::bigint) into password_at
    from jsonb_array_elements(amr) entry
    where entry ->> 'method' = 'password';
  end if;
  if password_at is null or password_at < extract(epoch from now()) - 600 then
    raise exception 'reauthentication_required' using errcode = '42501';
  end if;

  if exists (
    select 1 from storage.objects
    where bucket_id = 'exercise-images' and (storage.foldername(name))[1] = uid::text
  ) then
    raise exception 'images_pending' using errcode = '55000';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
