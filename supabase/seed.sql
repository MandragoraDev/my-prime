-- =============================================================================
-- Prime · Personal OS — Catálogo base (50 ejercicios + 35 side quests)
-- -----------------------------------------------------------------------------
-- GENERADO por `npm run db:seed-sql` desde src/lib/seed/*.ts. No lo edites a mano.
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
    (p_user_id, 'e0000000-0000-4000-8000-000000000001', 'Press de banca con barra', 'chest', array['triceps', 'shoulders']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Bench_Press_-_Medium_Grip/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000002', 'Press inclinado con barra', 'chest', array['shoulders', 'triceps']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Incline_Bench_Press_-_Medium_Grip/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000003', 'Press de banca con mancuernas', 'chest', array['triceps', 'shoulders']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Bench_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000004', 'Press inclinado con mancuernas', 'chest', array['shoulders', 'triceps']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Incline_Dumbbell_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000005', 'Aperturas con mancuernas', 'chest', array['shoulders']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Flyes/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000006', 'Cruce de poleas', 'chest', array['shoulders']::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Crossover/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000007', 'Press de pecho en máquina', 'chest', array['triceps', 'shoulders']::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leverage_Chest_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000008', 'Contractor de pecho (pec deck)', 'chest', '{}'::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Butterfly/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000009', 'Fondos en paralelas', 'chest', array['triceps', 'shoulders']::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dips_-_Chest_Version/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000010', 'Flexiones', 'chest', array['triceps', 'shoulders', 'abs']::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Pushups/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000011', 'Dominadas', 'lats', array['biceps', 'upper_back']::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Pullups/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000012', 'Jalón al pecho', 'lats', array['biceps', 'upper_back']::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Wide-Grip_Lat_Pulldown/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000013', 'Remo con barra', 'upper_back', array['lats', 'biceps', 'lower_back']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Bent_Over_Barbell_Row/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000014', 'Remo con mancuerna a una mano', 'lats', array['upper_back', 'biceps']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/One-Arm_Dumbbell_Row/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000015', 'Remo sentado en polea', 'upper_back', array['lats', 'biceps']::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Seated_Cable_Rows/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000016', 'Remo en máquina', 'upper_back', array['lats', 'biceps']::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leverage_Iso_Row/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000017', 'Pullover en polea alta', 'lats', '{}'::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Straight-Arm_Pulldown/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000018', 'Peso muerto convencional', 'lower_back', array['glutes', 'hamstrings', 'traps', 'quads']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Deadlift/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000019', 'Encogimientos con mancuernas', 'traps', array['forearms']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Shrug/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000020', 'Hiperextensiones', 'lower_back', array['glutes', 'hamstrings']::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hyperextensions_Back_Extensions/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000021', 'Sentadilla con barra', 'quads', array['glutes', 'hamstrings', 'lower_back']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Squat/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000022', 'Prensa de piernas', 'quads', array['glutes', 'hamstrings']::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leg_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000023', 'Sentadilla hack', 'quads', array['glutes']::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hack_Squat/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000024', 'Sentadilla búlgara con mancuernas', 'quads', array['glutes', 'hamstrings']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Split_Squat_with_Dumbbells/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000025', 'Zancadas con mancuernas', 'quads', array['glutes', 'hamstrings']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Lunges/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000026', 'Extensión de cuádriceps', 'quads', '{}'::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Leg_Extensions/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000027', 'Peso muerto rumano', 'hamstrings', array['glutes', 'lower_back']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Romanian_Deadlift/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000028', 'Curl femoral tumbado', 'hamstrings', array['calves']::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Lying_Leg_Curls/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000029', 'Curl femoral sentado', 'hamstrings', '{}'::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Seated_Leg_Curl/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000030', 'Hip thrust con barra', 'glutes', array['hamstrings']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Hip_Thrust/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000031', 'Elevación de talones de pie', 'calves', '{}'::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Standing_Calf_Raises/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000032', 'Elevación de talones sentado', 'calves', '{}'::text[], 'machine', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Seated_Calf_Raise/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000033', 'Press militar con barra', 'shoulders', array['triceps', 'traps']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Standing_Military_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000034', 'Press de hombro con mancuernas', 'shoulders', array['triceps']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Shoulder_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000035', 'Elevaciones laterales con mancuernas', 'shoulders', array['traps']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Side_Lateral_Raise/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000036', 'Elevaciones laterales en polea', 'shoulders', '{}'::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Seated_Lateral_Raise/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000037', 'Face pull', 'rear_delts', array['upper_back', 'traps']::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Face_Pull/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000038', 'Pájaros con mancuernas', 'rear_delts', array['upper_back']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Reverse_Flyes/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000039', 'Curl con barra', 'biceps', array['forearms']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Barbell_Curl/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000040', 'Curl con mancuernas', 'biceps', array['forearms']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Dumbbell_Bicep_Curl/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000041', 'Curl martillo', 'biceps', array['forearms']::text[], 'dumbbell', 'per_hand', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hammer_Curls/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000042', 'Curl predicador (banco Scott)', 'biceps', '{}'::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Preacher_Curl/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000043', 'Extensión de tríceps en polea', 'triceps', '{}'::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Triceps_Pushdown/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000044', 'Extensión de tríceps sobre la cabeza en polea', 'triceps', '{}'::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Rope_Overhead_Triceps_Extension/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000045', 'Press francés con barra Z', 'triceps', '{}'::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/EZ-Bar_Skullcrusher/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000046', 'Extensión de tríceps con mancuerna sobre la cabeza', 'triceps', '{}'::text[], 'dumbbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Standing_Dumbbell_Triceps_Extension/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000047', 'Press de banca agarre cerrado', 'triceps', array['chest', 'shoulders']::text[], 'barbell', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Close-Grip_Barbell_Bench_Press/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000048', 'Crunch en polea', 'abs', '{}'::text[], 'cable', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Cable_Crunch/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000049', 'Elevaciones de piernas colgado', 'abs', '{}'::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Hanging_Leg_Raise/0.jpg', false),
    (p_user_id, 'e0000000-0000-4000-8000-000000000050', 'Rueda abdominal', 'abs', '{}'::text[], 'bodyweight', 'total', 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/Ab_Roller/0.jpg', false)
  on conflict (user_id, id) do nothing;

  insert into public.side_quest_catalog
    (user_id, id, title, description, attribute, rarity, context, xp_reward)
  values
    (p_user_id, '5e000000-0000-4000-8000-000000000001', 'Serie extra', 'Añade una serie efectiva extra al último ejercicio de tu rutina de hoy.', 'STR', 'common', 'gym_day', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000002', 'Flexiones exprés', 'Haz 3 series de flexiones dejando 1–2 repeticiones en reserva.', 'STR', 'common', 'home', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000003', 'Agarre de hierro', 'Acumula 2 minutos colgado de una barra (dead hang), en las series que necesites.', 'STR', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000004', 'Superar la marca', 'Supera en peso o repeticiones tu última marca en el primer ejercicio de la rutina.', 'STR', 'rare', 'gym_day', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000005', 'Centurión', 'Completa 100 sentadillas con peso corporal a lo largo del día.', 'STR', 'rare', 'home', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000006', 'Tempo controlado', 'Haz todas las series efectivas de un ejercicio con 3 segundos de fase excéntrica.', 'STR', 'rare', 'gym_day', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000007', 'Golpe Crítico', 'Consigue un nuevo PR (1RM estimado) en cualquier ejercicio hoy.', 'STR', 'epic', 'gym_day', 100),
    (p_user_id, '5e000000-0000-4000-8000-000000000008', 'Paseo de exploración', 'Camina 20 minutos seguidos al aire libre.', 'AGI', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000009', 'Bisagras sueltas', 'Dedica 10 minutos a movilidad de cadera, tobillos y columna torácica.', 'AGI', 'common', 'home', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000010', 'Calentamiento de élite', 'Haz 5 minutos de movilidad dinámica antes del primer ejercicio.', 'AGI', 'common', 'gym_day', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000011', 'Diez mil pasos', 'Llega a 10.000 pasos hoy.', 'AGI', 'rare', 'any', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000012', 'Saltador', 'Completa 5 rondas de 1 minuto de comba (o saltos en el sitio) con 30 s de descanso.', 'AGI', 'rare', 'home', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000013', 'Finisher de cardio', 'Termina el entreno con 10 minutos de cardio: bici, remo o cinta inclinada.', 'AGI', 'rare', 'gym_day', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000014', 'Explorador incansable', 'Acumula 60 minutos de caminata, trote o bici hoy.', 'AGI', 'epic', 'any', 100),
    (p_user_id, '5e000000-0000-4000-8000-000000000015', 'Pergaminos antiguos', 'Lee 10 páginas de un libro de no ficción.', 'INT', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000016', 'Bitácora del aventurero', 'Escribe 5 minutos en tu diario: qué hiciste hoy y qué aprendiste.', 'INT', 'common', 'home', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000017', 'Concepto nuevo', 'Aprende un concepto nuevo y explícalo en tres frases, en voz alta o por escrito.', 'INT', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000018', 'Estudio profundo', 'Estudia o practica una habilidad 45 minutos seguidos con el móvil en otra habitación.', 'INT', 'rare', 'home', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000019', 'Políglota', 'Practica un idioma durante 20 minutos.', 'INT', 'rare', 'any', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000020', 'Analista de combate', 'Revisa tu progreso en un ejercicio y deja una nota técnica para el próximo entreno.', 'INT', 'rare', 'gym_day', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000021', 'Maestro del enfoque', 'Completa dos bloques de 50 minutos de trabajo profundo sin redes sociales.', 'INT', 'epic', 'home', 100),
    (p_user_id, '5e000000-0000-4000-8000-000000000022', 'Poción matutina', 'Bebe 500 ml de agua antes de las 10:00.', 'STA', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000023', 'Ración de verdes', 'Incluye una porción de verduras en dos comidas de hoy.', 'STA', 'common', 'home', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000024', 'Combustible post-batalla', 'Toma 30 g o más de proteína en las 2 horas siguientes al entreno.', 'STA', 'common', 'gym_day', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000025', 'Sin azúcar añadido', 'Pasa el día sin bebidas azucaradas ni dulces.', 'STA', 'rare', 'any', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000026', 'Descanso del guerrero', 'Acuéstate antes de las 23:00 y duerme 7 horas o más.', 'STA', 'rare', 'home', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000027', 'Meta proteica', 'Alcanza tu objetivo diario de proteína (aprox. 1,6–2 g por kg de peso).', 'STA', 'rare', 'any', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000028', 'Templo sagrado', 'Día impecable: 3 L de agua, cero ultraprocesados y 8 horas de sueño.', 'STA', 'epic', 'any', 100),
    (p_user_id, '5e000000-0000-4000-8000-000000000029', 'Temple de hielo', 'Termina la ducha con 30 segundos de agua fría.', 'WIL', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000030', 'Orden en la base', 'Dedica 10 minutos a ordenar tu habitación o tu espacio de trabajo.', 'WIL', 'common', 'home', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000031', 'Respiración consciente', 'Medita o haz respiración consciente durante 5 minutos.', 'WIL', 'common', 'any', 20),
    (p_user_id, '5e000000-0000-4000-8000-000000000032', 'Ayuno digital', 'Pasa 2 horas seguidas sin redes sociales antes de las 22:00.', 'WIL', 'rare', 'any', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000033', 'Concentración de monje', 'Completa el entreno sin abrir redes sociales entre series.', 'WIL', 'rare', 'gym_day', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000034', 'La tarea temida', 'Termina esa tarea que llevas días posponiendo.', 'WIL', 'rare', 'home', 45),
    (p_user_id, '5e000000-0000-4000-8000-000000000035', 'Voluntad de hierro', 'Pasa el día entero sin redes sociales de entretenimiento.', 'WIL', 'epic', 'any', 100)
  on conflict (user_id, id) do nothing;
end;
$$;

-- Solo la invocan el trigger de alta y el SQL Editor, nunca la API pública.
revoke all on function public.seed_default_catalog(uuid) from public, anon, authenticated;

-- Siembra a los usuarios ya registrados.
select public.seed_default_catalog(id) from auth.users;
