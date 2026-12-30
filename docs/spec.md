# MASTER SPECIFICATION: PERSONAL OS — GYM, HÁBITOS & RPG (ESTILO WOW)

Actúa como un Arquitecto de Software Senior, Ingeniero Full-Stack y Diseñador UI/UX especializado en aplicaciones móviles PWA. Vamos a construir una aplicación web progresiva (PWA) de uso personal que unifica tres pilares en un solo ecosistema:
1. **Tracker de Gimnasio con Sobrecarga Progresiva Inteligente.**
2. **Sistema de Hábitos (Main Quests) y Retos Dinámicos (Side Quests).**
3. **Hoja de Personaje RPG inspirada en World of Warcraft (Atributos, Clases, Buffs/Debuffs y XP).**

---

## 1. STACK TECNOLÓGICO Y ARQUITECTURA

- **Framework:** Next.js (App Router) + TypeScript estricto.
- **Estilos y UI:** Tailwind CSS + Lucide Icons + Framer Motion (micro-interacciones sutiles, animaciones de subida de nivel y "Golpe Crítico").
- **Gráficas:** Recharts (curvas de 1RM y volumen) + componente propio para Heatmap anual estilo GitHub + SVG interactivo para mapa corporal muscular.
- **Base de Datos y Persistencia (Arquitectura Híbrida Offline-First):**
  - **Local (Cliente):** IndexedDB usando **Dexie.js** para lecturas y escrituras instantáneas sin internet (crítico en el gimnasio).
  - **Nube (Respaldo y Sync):** **Supabase (PostgreSQL)** con Auth simple (usuario único personal) y Row Level Security (RLS).
  - **Sincronización:** Cola de sincronización (`sync_queue` o campo `synced_at` / `updated_at`) que empuja cambios locales a Supabase en segundo plano al detectar conexión y descarga el estado más reciente al iniciar.
- **Capacidades PWA:** `manifest.json`, Service Worker (con `@serwist/next` o equivalente moderno compatible con App Router), íconos instalables, soporte para **Screen Wake Lock API** (evita que la pantalla se apague durante el entrenamiento) y `navigator.vibrate()` para feedback háptico.

---

## 2. IDENTIDAD VISUAL Y UX (ESTÉTICA DARK RPG ESTOICA)

- **Paleta de colores (tema «Estoa»):** Modo oscuro de piedra cálida (`#0D0C0A` fondo base, `#161513` tarjetas, `#2E2B27` bordes sutiles), texto color mármol/hueso (`#E8E4DC`) y **bronce** (`#CEA17A`) como acento de interfaz. Tranquilo y sobrio: sin neón ni brillos. Debe sentirse como un **HUD RPG minimalista con vibras estoicas** (piedra, mármol, bronce, capitales romanas en los títulos), inspirado en la hoja de personaje de World of Warcraft. *(Revisado a petición del usuario: sustituye al HUD táctico con acento cian neón.)*
- **Colores semánticos de Atributos y Rareza** (mismos tonos, versión terrosa):
  - `STR` (Fuerza): Terracota/Ocre (`#C15F4D` / `#D48B52`)
  - `AGI` (Agilidad): Verde laurel (`#75A869`)
  - `INT` (Intelecto): Azul pizarra (`#518FC2`)
  - `STA` (Aguante/Vitalidad): Dorado ocre (`#BF9840`)
  - `WIL` (Disciplina/Espíritu): Morado ciruela (`#985A96`)
  - Rarezas de Side Quests: Común (`#75A869` verde), Rara (`#518FC2` azul), Épica (`#985A96` morado).
  - XP: dorado (`#E3B667`).
- **Diseño Mobile-First:** Navegación inferior fija (Bottom Tab Bar) con 4 pestañas principales, diseñada para uso cómodo con una mano en el celular, pero responsive para visualizar gráficas y editar rutinas en PC.

---

## 3. ESTRUCTURA DE NAVEGACIÓN (4 PESTAÑAS)

1. **Hoy (Dashboard Principal):**
   - Cabecera compacta: Nivel del personaje, Clase actual, barra de XP horizontal y fila de Buffs/Debuffs activos.
   - Tarjeta destacada: **"Entreno de Hoy"** mostrando automáticamente la siguiente rutina de la cola rotativa (con botón "Iniciar Entreno" y opción discreta para cambiar de rutina).
   - **Main Quests (Hábitos Diarios):** Agrupados por bloque horario (`Mañana`, `Tarde`, `Noche`).
   - **Tablón de Side Quests:** 2 a 3 misiones generadas para el día con su etiqueta de rareza, recompensa de XP y botón de `Reroll` (1 uso diario).
   - **Máxima del día:** una cita estoica con su fuente (Marco Aurelio, Séneca, Epicteto…), integrada en la app y la misma en todos los dispositivos (`src/lib/stoic/maxims.ts`).
   - **Diario estoico:** intención de la mañana (*premeditatio malorum*: qué puede complicarse y cómo responder) y examen de la noche (Séneca: qué hice bien, en qué fallé, qué haré mejor). Una entrada por día y tipo; la primera vez da +15 XP (Disciplina por la mañana, Intelecto por la noche). Historial en una hoja desde la misma tarjeta.
   - **Examen semanal** (lunes y martes, hasta cerrarlo): entrenos, volumen, % de hábitos, XP, récords y peso de la semana pasada frente a la anterior.
2. **Gym:**
   - Gestor de Rutinas (cola rotativa ordenada: Día A, Día B, Día C, Día D...).
   - Catálogo visual de ejercicios (buscador por nombre/músculo, imágenes/GIFs y botón para crear ejercicios personalizados subiendo imagen a Supabase Storage o pegando URL).
   - Historial cronológico de sesiones pasadas. **Corregir series** de una sesión terminada (peso, reps o quitar series): recalcula 1RM, volumen, récords del ejercicio en orden cronológico (también en sesiones posteriores) y su XP.
   - En el entreno activo: **calculadora de discos** para ejercicios con barra (discos por lado del peso objetivo; barra y discos disponibles configurables por dispositivo) y **aviso de estancamiento** tras 3 sesiones sin superar el mejor 1RM (sugiere una descarga del −10 % o cambiar el rango de reps; se calla mientras se hace la descarga).
3. **Personaje (Hoja RPG estilo WoW):**
   - Avatar, Nivel General, Título/Clase dinámica y barra de XP principal (estilo *Rested XP* en azul/morado cuando hay racha activa).
   - **Hazañas:** logros únicos calculados a partir de los datos (entrenos, récords, fuerza relativa, volumen acumulado, flexiones, km, semana perfecta, pesajes seguidos, side quests). Dan XP una sola vez (40/80/150 según rareza) como `bonus` en `xp_ledger` con `source_id` fijo por hazaña; se retiran solo si una corrección o un borrado de entreno deja de cumplirlas.
   - **Memento mori:** la vida en semanas (90 años × 52) a partir de `profiles.birth_date` (opcional).
   - **Avatar en pixel art** (original, generado en código en `src/lib/rpg/sprite.ts`): cada clase tiene su equipo (p. ej. hoplita con casco corintio para Guerrero Protección, centurión para Guerrero Armas) y mejora con el nivel: capa desde el nivel 5 y remates dorados desde el 10. Respira y parpadea (sin animación con «reducir movimiento»). Sustituye a la foto de perfil: `profiles.avatar_url` queda sin uso en la interfaz.
   - **5 Barras Horizontales de Atributos** (`STR`, `AGI`, `INT`, `STA`, `WIL`) mostrando nivel individual, progreso numérico (`420 / 600 XP`) y barra de progreso con color semántico. *(No usar gráfico de radar/pentágono).*
   - Panel de **Buffs y Debuffs** con tooltips explicando qué los activó y su efecto.
   - **Mapa Corporal Muscular (SVG):** Ilumina en tonos cálidos los grupos musculares trabajados en los últimos 4–5 días según las sesiones registradas.
   - **Heatmap Anual estilo GitHub:** Intensidad diaria basada en % de hábitos completados + entrenamiento.
4. **Progreso (Analítica):**
   - Selector de ejercicio con gráfica de evolución de **1RM estimado** y **peso máximo** a lo largo del tiempo.
   - Volumen total semanal/mensual levantado (en kg).
   - **Peso corporal:** pesaje semanal (la tarjeta «Pesaje del lunes» aparece en Hoy cada lunes hasta registrarlo; se puede registrar o corregir cualquier día desde Progreso). Último peso, cambio frente al anterior y desde el inicio, y curva. No da XP: es solo registro. No se guarda la altura (el IMC no sirve para quien entrena fuerza).
   - **Fuerza relativa (automática):** mejor 1RM estimado de los últimos 90 días ÷ peso corporal vigente el día de la serie (`1,0×` = levantar tu propio peso). Solo barra y mancuernas (con mancuernas cuenta la suma de las dos), series de hasta 15 reps. No requiere introducir nada.
   - **Actividad:** totales semanales (12 semanas) de cualquier hábito con cantidad —p. ej. Flexiones (reps), Saltar la cuerda (min), Correr (km), disponibles como plantillas rápidas—, con esta semana, media semanal y mejor día.
   - Consistencia de hábitos por mes y tabla de Récords Personales (PRs) históricos.

---

## 4. ESPECIFICACIÓN FUNCIONAL DETALLADA

### MÓDULO A: GIMNASIO (SOBRECARGA PROGRESIVA)

1. **Cola Rotativa de Rutinas:**
   - Las rutinas no se amarran a días rígidos de la semana. Tienen un campo `order_index`.
   - La app consulta la última `workout_session` completada y sugiere automáticamente la siguiente rutina en el ciclo (si terminó la última, vuelve a la primera).
2. **Pantalla de Entrenamiento Activo:**
   - Activa la *Screen Wake Lock API* al iniciar.
   - Muestra el cronómetro total de la sesión y cada ejercicio con su imagen miniatura y sus **notas fijadas** (ej. *"Banco inclinación 3, agarre neutro"*).
   - **Ghost Text:** Cada fila de serie muestra en texto gris lo logrado exactamente en esa misma serie en la última sesión de ese ejercicio (ej. `Ant: 25 kg × 10`).
   - **Algoritmo de Doble Progresión ("Meta de hoy"):**
     - Cada ejercicio en una plantilla tiene `target_reps_min`, `target_reps_max` (ej. 8–12) y `weight_increment` (ej. `2` kg para mancuerna, `2.5` kg para barra).
     - Si en la última sesión el usuario alcanzó o superó `target_reps_max` en todas sus series efectivas, la app muestra un badge de sugerencia: `Subir a [ÚltimoPeso + Incremento] kg × [target_reps_min] reps`.
     - Si quedó dentro del rango, sugiere: `Mantener [ÚltimoPeso] kg y superar reps anteriores`.
   - **Tipos de Serie y Campos:**
     - Tocar el número de serie alterna entre **Efectiva (`1, 2, 3...`)** y **Calentamiento (`W`)**. Las series `W` NO cuentan para PRs ni para el algoritmo de progresión.
     - Campos por serie: Peso (indicando si es `por mancuerna` o `total barra`), Reps, selector rápido de **RIR** (`0, 1, 2, 3+`) y checkbox de completado.
   - **Temporizador de Descanso Resiliente:**
     - Al marcar una serie como completada, inicia un temporizador configurable por ejercicio (default `90s` o `120s`).
     - **Implementación obligatoria:** Guardar `rest_end_timestamp = Date.now() + durationMs` y calcular el tiempo restante contra el reloj del sistema para que no se desfase si la pantalla se apaga o el usuario cambia a WhatsApp/TikTok. Disparar vibración y sonido suave al llegar a 0.
   - **Detección Automática de PRs (Fórmula de Epley):**
     - Calcular $1RM = \text{Peso} \times (1 + \text{Reps} / 30)$ en cada serie efectiva completada.
     - Si supera el mejor 1RM histórico de ese ejercicio, mostrar notificación toast animada de **"¡GOLPE CRÍTICO! Nuevo PR (+20 XP STR)"**.
   - **Resumen Post-Entreno (Recap Modal):**
     - Al finalizar la sesión, mostrar: duración total, volumen total (kg), PRs rotos, desglose de XP ganada y marcar automáticamente como completado cualquier hábito vinculado al gym.

### MÓDULO B: HÁBITOS (MAIN QUESTS) Y SIDE QUESTS

1. **Tipos de Hábitos:**
   - `binary`: Sí/No (ej. tomar creatina, tender la cama).
   - `quantitative`: Meta numérica con unidad y botones de incremento rápido configurables (ej. Agua: meta `3000 ml`, botones `+250`, `+500`; Lectura: meta `20 págs`).
   - `linked`: Se completa automáticamente por eventos del sistema (ej. `on_workout_complete`).
2. **Frecuencia Flexible y Congelamiento:**
   - Soportar `daily`, `specific_days` (ej. Lun–Vie) o `x_per_week` (ej. 4 veces/semana).
   - Incluir 2 "Días de Descanso / Freeze" al mes por hábito para no romper rachas injustamente.
3. **Motor de Side Quests ("Tablón de Misiones"):**
   - Catálogo precargado (seed inicial de al menos **30 misiones variadas** en español) etiquetadas por: `attribute` (`STR`, `AGI`, `INT`, `STA`, `WIL`), `rarity` (`common`: +20 XP, `rare`: +45 XP, `epic`: +100 XP) y `context` (`gym_day`, `home`, `any`).
   - **Generación diaria inteligente (3 misiones por día):**
     1. *Misión Correctiva:* Detecta el atributo con menos XP ganada en los últimos 7 días y elige una misión `common` o `rare` de ese atributo.
     2. *Misión Contextual:* Si el usuario tiene entreno pendiente hoy, elige una misión con `context = 'gym_day'`; si no, `home` o `any`.
     3. *Comodín Sorpresa:* Selección aleatoria evitando repetir misiones de los últimos 7 días (con baja probabilidad de tirar una `epic`).
   - **Reroll:** 1 cambio gratuito por día para reemplazar una Side Quest no completada por otra de la misma rareza.
4. **Hábitos repetidos:** si hay dos hábitos vivos con el mismo nombre (sin distinguir mayúsculas, tildes ni espacios), tipo, unidad y evento, Main Quests muestra un aviso con **Fusionar**. Se conserva la copia con más días completados (o la más antigua), recibe los registros de las demás y, si dos copias tienen registro el mismo día, se queda el mejor (completado > congelado > mayor valor) y se revierte la XP del otro. El botón «Crear hábito» ignora el doble toque.

### MÓDULO C: MOTOR RPG (XP, NIVELES, CLASES Y BUFFS)

1. **Curva de Nivel (por Atributo y General):**
   - Fórmula de XP necesaria para pasar del nivel $L$ al $L+1$:
     $$\text{XP\_Requerida}(L) = \lfloor 100 \times L^{1.3} \rfloor$$
   - Cada uno de los 5 atributos tiene su propia XP acumulada y su propio nivel.
   - El **Nivel de Personaje** se calcula sobre la XP total acumulada (o fórmula escalada equivalente).
2. **Asignación de XP Base:**
   - Hábito binario completado: `+15 XP` al atributo asignado.
   - Hábito cuantitativo completado al 100%: `+25 XP` al atributo asignado.
   - Sesión de Gym completada: `+60 XP STR` + `+15 XP WIL`.
   - Nuevo PR ("Golpe Crítico"): `+20 XP STR`.
   - Completar 100% de Main Quests del día: Bono `+25 XP WIL`.
3. **Clases Dinámicas (calculadas con XP de los últimos 30 días):**
   - Evaluar los 2 atributos con mayor XP reciente (si la diferencia entre el mayor y el menor es < 15%, asignar **Druida del Equilibrio**):
     - `STR + STA` → **Guerrero Protección (Tanque)**
     - `STR + AGI` → **Guerrero Furia**
     - `INT + WIL` → **Mago Arcano**
     - `STA + WIL` → **Paladín**
     - `AGI + INT` → **Pícaro Estratega**
     - `STR + INT` → **Caballero de la Muerte / Battlemage**
     - Otras combinaciones → Mapeo completo de clases temáticas.
4. **Sistema de Buffs y Debuffs (No punitivos):**
   - **Buffs (borde verde):**
     - *Furia del Hierro:* 3+ entrenos de gym en los últimos 7 días → `+10% XP en STR`.
     - *Hidratación Óptima:* 5+ días seguidos cumpliendo hábito de agua → `+10% XP en STA`.
     - *Racha Imparable (Rested XP):* 3+ días seguidos completando >= 80% de hábitos → Barra de XP principal cambia a azul/morado brillante y otorga `+10% XP general`.
   - **Debuffs (borde rojo suave, solo visuales, NUNCA restan XP):**
     - *Mente Oxidada:* 4+ días sin sumar XP en `INT`.
     - *Atrofia:* 6+ días sin sumar XP en `STR`.
     - Desaparecen inmediatamente al registrar cualquier actividad de ese atributo.

---

## 5. ESQUEMA DE BASE DE DATOS (SUPABASE POSTGRESQL + MIRROR EN DEXIE)

Genera el archivo `supabase/schema.sql` con las siguientes tablas (todas con `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`, `user_id UUID REFERENCES auth.users`, `created_at`, `updated_at` y políticas RLS):

1. `profiles`: `username`, `avatar_url`, `total_xp`, `level`, `current_class`, `str_xp`, `agi_xp`, `int_xp`, `sta_xp`, `wil_xp`, `birth_date` (opcional, memento mori), `gym_enabled` (false: solo hábitos, el gym se oculta).
2. `exercises`: `name`, `muscle_group`, `secondary_muscles` (text[]), `equipment_type` (`barbell`, `dumbbell`, `machine`, `cable`, `bodyweight`), `weight_mode` (`total`, `per_hand`), `image_url`, `pinned_notes`, `is_custom`.
3. `workout_templates`: `name`, `description`, `order_index`, `is_active`.
4. `template_exercises`: `template_id`, `exercise_id`, `order_index`, `target_sets`, `target_reps_min`, `target_reps_max`, `weight_increment`, `rest_seconds`.
5. `workout_sessions`: `template_id`, `name`, `started_at`, `finished_at`, `total_volume`, `notes`, `xp_earned`.
6. `workout_sets`: `session_id`, `exercise_id`, `set_order`, `set_type` (`working`, `warmup`), `weight`, `reps`, `rir`, `estimated_1rm`, `is_pr`, `completed_at`.
7. `habits`: `name`, `type` (`binary`, `quantitative`, `linked`), `linked_event`, `target_value`, `unit`, `quick_increments` (numeric[], admite decimales como 0,5 km), `time_of_day` (`morning`, `afternoon`, `night`, `any`), `frequency_type`, `frequency_config` (jsonb), `attribute` (`STR`, `AGI`, `INT`, `STA`, `WIL`), `xp_reward`, `is_active`.
8. `habit_logs`: `habit_id`, `log_date` (DATE), `current_value`, `completed` (bool), `is_frozen` (bool), `xp_earned`.
9. `side_quest_catalog`: `title`, `description`, `attribute`, `rarity` (`common`, `rare`, `epic`), `context` (`gym_day`, `home`, `any`), `xp_reward`.
10. `daily_side_quests`: `quest_id`, `assigned_date` (DATE), `completed` (bool), `rerolled` (bool), `completed_at`.
11. `xp_ledger`: `attribute`, `amount`, `source_type` (`workout`, `pr`, `habit`, `side_quest`, `bonus`), `source_id`, `created_at` (fundamental para calcular clases de los últimos 30 días, buffs y debuffs con exactitud).
12. `body_weights`: `measured_on` (DATE), `weight_kg` (numeric 20–400). Un pesaje por día (repetir el día lo corrige).
13. `journal_entries`: `entry_date` (DATE), `kind` (`morning`, `evening`), `answers` (jsonb por clave de pregunta).

---

## 6. PLAN DE EJECUCIÓN POR FASES (INSTRUCCIONES PARA CLAUDE CODE)

Trabaja de forma incremental. **NO intentes programar todo en un solo paso.** Al terminar cada fase, verifica que `npm run build` y TypeScript compilen sin errores antes de continuar:

- **Fase 0 — Base del Proyecto y Datos:** Inicializar Next.js + Tailwind + TypeScript, configurar el tema oscuro HUD, crear `supabase/schema.sql`, configurar cliente de Supabase, configurar Dexie.js (IndexedDB) y crear scripts de *seed* con ejercicios básicos de gym (pecho, espalda, pierna, hombros, brazos) y 30 Side Quests iniciales.
- **Fase 1 — Módulo de Gym (MVP funcional):** Catálogo de ejercicios con imágenes y creación de ejercicios propios, gestor de rutinas rotativas, pantalla de entrenamiento activo con Ghost Text, algoritmo de doble progresión, series W/efectivas, RIR, temporizador basado en timestamp + Wake Lock, detección de PRs (Epley) y Recap Modal.
- **Fase 2 — Módulo de Hábitos y Side Quests:** Pantalla "Hoy" con hábitos binarios/cuantitativos/vinculados, botones de incremento rápido, rachas con freeze, y el Tablón de Side Quests con generación inteligente y botón de Reroll.
- **Fase 3 — Motor RPG estilo WoW y Analítica:** Integración de `xp_ledger`, cálculo de niveles/atributos/clases/buffs/debuffs, Hoja de Personaje con las 5 barras horizontales, Mapa Corporal Muscular SVG, Heatmap anual estilo GitHub y pestaña de Progreso con gráficas de Recharts.
- **Fase 4 — Sincronización Offline-First y PWA:** Motor de sync bidireccional Dexie <-> Supabase, `manifest.json`, Service Worker, vibración háptica y pulido final de UX móvil.
