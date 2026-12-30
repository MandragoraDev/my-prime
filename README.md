# Prime · Personal OS

PWA personal que une **gimnasio con sobrecarga progresiva**, **hábitos (Main Quests) y retos diarios (Side Quests)** y una **hoja de personaje RPG** estilo World of Warcraft. Offline-first: todo se lee y escribe en IndexedDB y se respalda en Supabase.

Especificación completa: [docs/spec.md](docs/spec.md).

## Estado

| Fase | Contenido | Estado |
| --- | --- | --- |
| 0 | Base del proyecto, tema HUD, esquema SQL, Dexie, Supabase, seeds | ✅ |
| 1 | Módulo de Gym: catálogo y ejercicios propios, cola rotativa, entreno activo (Ghost Text, doble progresión, RIR, descanso, Wake Lock), PRs y resumen | ✅ |
| 2 | Hoy: hábitos binarios/cuantitativos/vinculados, rachas con congelaciones, Tablón de Side Quests con reroll | ✅ |
| 3 | Motor RPG (XP, niveles, clases, buffs/debuffs), hoja de personaje, mapa muscular, heatmap anual, Progreso con gráficas | ✅ |
| 4 | Sincronización Dexie ↔ Supabase, cuenta, PWA instalable con service worker offline | ✅ |
| 4.1 | Peso corporal (pesaje de los lunes), fuerza relativa automática, totales semanales de actividad (flexiones, cuerda, correr) | ✅ |
| 4.2 | Corregir sesiones terminadas, calculadora de discos, aviso de estancamiento, examen semanal, hazañas, máxima del día, diario estoico, memento mori, sonido de cuenco y textura de piedra | ✅ |
| 4.3 | Fusionar hábitos repetidos, protección contra doble toque y elección «combinar / usar la cuenta» al enlazar un dispositivo con datos | ✅ |
| 4.4 | Varias cuentas: bienvenida, contraseña olvidada, borrar cuenta, privacidad y catálogo propio por cuenta (aislamiento y sync probados con dos cuentas en un Supabase local) | ✅ (correo real pendiente de configurar) |

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript estricto · Tailwind CSS 4 · Lucide · Motion · Recharts · Dexie 4 (IndexedDB) · Supabase (Postgres + Auth + Storage) · service worker propio (esbuild).

## Puesta en marcha

```bash
npm install
npm run dev          # http://localhost:3000
```

Sin variables de entorno la app funciona en **modo solo-local**: el catálogo base se siembra en IndexedDB al primer arranque.

### Conectar Supabase (copia en la nube y varios dispositivos)

1. Crea un proyecto en Supabase.
2. En **SQL Editor**, ejecuta `supabase/schema.sql` y después `supabase/seed.sql`.
   - Crea las 13 tablas con RLS, el bucket `exercise-images` y un trigger que, al registrarte, crea tu perfil y siembra el catálogo (50 ejercicios + 35 side quests).
   - Ambos scripts son idempotentes: puedes volver a ejecutarlos. Ejecuta siempre **los dos seguidos**, `schema.sql` primero.
3. Copia `.env.example` a `.env.local` y rellena la URL y la clave pública del proyecto.
4. En **Authentication → Providers → Email**, deja activado email + contraseña. Si mantienes «Confirm email», tendrás que confirmar el correo antes del primer inicio de sesión.
5. En la app: **Personaje → ⚙ Ajustes → Cuenta y sincronización** → crear cuenta o entrar. Lo que ya registraste en local se sube solo.
6. Para que funcione «Olvidé mi contraseña» con cualquier persona hace falta un SMTP propio: el de Supabase solo envía a miembros del equipo.
   - **Authentication → Emails → SMTP Settings**: los datos de tu proveedor (p. ej. [Resend](https://resend.com/docs/send-with-supabase-smtp)).
   - **Authentication → Emails → Reset password**: pega `supabase/templates/recuperar-contrasena.html` (lleva un código y un enlace).
   - **Authentication → URL Configuration → Site URL**: la dirección pública de la app.

### Cuentas

- **Bienvenida**: solo en el primer uso, sin sesión ni datos locales. Funciona sin conexión.
- **Contraseña olvidada**: el código se escribe dentro de la app (el enlace del correo puede abrirse en un navegador que no es la PWA). Usa un cliente de Supabase aparte, con la sesión en memoria. La pantalla no revela si un email tiene cuenta.
- **Borrar cuenta** (`/borrar-cuenta`): borra las imágenes con la API de Storage y llama a `delete_own_account()`, que no recibe parámetros, solo borra a quien la llama y exige la contraseña escrita en los últimos 10 minutos. No hace falta ninguna clave secreta.
- **Catálogo**: cada cuenta tiene su copia; la clave en Postgres es `(user_id, id)`.

### Cómo funciona la sincronización

- Cada escritura local pasa por `src/lib/db/repo.ts`, que encola la fila en `sync_queue`.
- **Push**: sube la cola en orden padre → hijo (por las FKs) con `upsert` por `id`. Una fila rechazada (CHECK, RLS…) no bloquea al resto: queda en la cola y se muestra el error en Ajustes.
- **Pull**: por tabla, filas con `updated_at` posterior al cursor guardado (`meta.sync_cursor:<tabla>`), paginadas por `(updated_at, id)`. Las filas con cambios locales pendientes no se sobrescriben.
- **Primer enlace**: se adopta el perfil que creó el servidor (conservando nombre/avatar si los personalizaste) y se asegura el catálogo base en el servidor.
  - Si este dispositivo **y** la cuenta ya tienen datos (hábitos, registros, rutinas, sesiones, pesajes o diario), la sync se detiene y Ajustes pregunta: **Usar los de la cuenta** (borra lo local y descarga la cuenta) o **Combinar ambos** (suma los dos; lo creado en ambos queda repetido). Los hábitos repetidos se pueden fusionar desde Hoy.
- **Disparadores**: al abrir, al iniciar sesión, al recuperar conexión, al volver a la app, cada 5 min y 3 s después de cada cambio.
- La base local queda ligada a la primera cuenta que sincroniza. Entrar con otra cuenta bloquea la sync hasta borrar los datos locales (Ajustes → Datos).

### PWA y modo offline

- `npm run build` empaqueta `sw/service-worker.ts` → `public/sw.js` (esbuild, versión nueva en cada build) y después ejecuta `next build`.
- El SW solo se registra en producción (`npm run build && npm start`). Precachea el HTML de todas las rutas y sus assets. Las navegaciones van a red primero, con la copia en caché como respaldo. Las imágenes del catálogo se cachean al verse.
- Para probarlo en el móvil hace falta HTTPS (o `localhost`).

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (sin service worker) |
| `npm run build` | Service worker + build de producción |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc` de la app y del service worker |
| `npm run build:sw` | Solo genera `public/sw.js` |
| `npm run db:seed-sql` | Regenera `supabase/seed.sql` desde `src/lib/seed/*.ts` |

## Estructura

```
supabase/            schema.sql (tablas, RLS, triggers, Storage) · seed.sql (generado)
scripts/             generate-seed-sql.ts · build-sw.mts
sw/                  service-worker.ts (tsconfig propio, lib webworker)
docs/spec.md         especificación maestra
public/icons/        iconos PWA (192, 512, maskable, apple-touch)
src/
  app/
    (tabs)/          Hoy (/), habitos, gym/{ejercicios,historial,rutina}, personaje, progreso, ajustes
    recuperar/ borrar-cuenta/ privacidad/   páginas de cuenta
    entreno/         entreno activo (sin barra inferior)
    manifest.ts      Web App Manifest
  components/
    gym/ workout/    catálogo, rutinas, historial, entreno activo
    habits/ quests/  Main Quests y Tablón de Side Quests
    rpg/ progress/   hoja de personaje, mapa muscular, heatmap, gráficas
    account/         bienvenida, entrar, contraseña, borrar cuenta
    settings/ sync/  ajustes, cuenta, indicador de sync
    providers/       DbBootstrap, SyncProvider, ServiceWorkerRegistrar
    ui/              botones, sheets, toasts, confirmaciones, formularios
  hooks/             relojes (useNow/useToday), wake lock, personaje, gym
  lib/
    db/              dexie.ts (esquema local) · repo.ts (escrituras + cola de sync) · seed.ts
    gym/             progresión, entreno activo, plantillas, ejercicios
    habits/          calendario, rachas, acciones
    quests/          generación del tablón diario
    rpg/             niveles, clases, buffs/debuffs, ledger de XP
    sync/            engine.ts (push/pull) · auth.ts · status.ts
    pwa/             evento de instalación
    seed/            catálogo base de ejercicios y side quests (ids fijos)
  types/db.ts        tipos de dominio (espejo de schema.sql)
```

## Reglas de juego (resumen)

- **XP para subir de nivel**: ⌊100 · L^1.3⌋, igual para el personaje y cada atributo.
- **Entreno**: +60 STR y +15 WIL al terminar, +20 por cada PR (1RM estimado con Epley; máximo uno por ejercicio y sesión; el primer registro no cuenta como PR).
- **Clase**: los 2 atributos con más XP en 30 días; si todos están dentro de un 15 %, Druida del Equilibrio.
- **Buffs**: Furia del Hierro (≥3 entrenos en 7 días, +10 % STR), Hidratación Óptima (racha ≥5 días de un hábito de agua, +10 % STA), Racha Imparable (≥3 días al 80 % de hábitos, +10 % todo y barra «rested»).
- **Debuffs**: Mente Oxidada (4 días sin XP de INT), Atrofia (6 días sin XP de STR).

Imágenes de ejercicios: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (dominio público).
