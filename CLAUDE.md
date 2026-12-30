@AGENTS.md

# Prime · Personal OS

PWA personal offline-first: gym + hábitos + RPG estilo WoW. La especificación completa y el plan por fases están en `docs/spec.md`; el estado de cada fase, en `README.md`.

## Reglas del proyecto

- Toda la interfaz está en **español**. El código (identificadores) en inglés.
- Trabajo por fases. Al cerrar cada una: `npm run lint`, `npm run typecheck` y `npm run build` sin errores, y actualizar la tabla de estado del README.
- **Datos**: la fuente de verdad en el cliente es IndexedDB (Dexie, `src/lib/db/dexie.ts`).
  - Lecturas: `useLiveQuery` contra `db` en componentes cliente. Dexie no se usa en Server Components.
  - Escrituras de datos del usuario: siempre con `insertRow(s)` / `updateRow` / `softDeleteRow(s)` de `src/lib/db/repo.ts`, que sellan timestamps y encolan la fila en `sync_queue`. No escribas en las tablas directamente (excepción: el motor de sync en `src/lib/sync/engine.ts`).
  - Operaciones que leen-y-escriben (completar serie, marcar hábito…) van serializadas con `serialize(key, …)` de `src/lib/lock.ts` para evitar dobles toques.
  - Borrados: lógicos (`deleted_at`). Filtra `deleted_at` en las lecturas.
- **Esquema**: `src/types/db.ts` refleja 1:1 `supabase/schema.sql`. Si cambias una columna, cambia ambos y añade una nueva `this.version(n)` en Dexie (nunca edites la versión ya publicada).
- **Seeds**: ids deterministas en `src/lib/seed/*.ts`. No reordenes ni reutilices números; añade al final, sube `SEED_VERSION` en `src/lib/db/seed.ts` y ejecuta `npm run db:seed-sql`.
- **Colores**: tokens en `src/app/globals.css` (`bg-hud-panel`, `text-attr-str`, `border-rarity-epic`…) y los mismos hex en `src/lib/constants.ts` para SVG/gráficas.
- **Next 16 con Cache Components**: nada de `new Date()` ni datos de petición en Server Components fuera de `Suspense` (calcula fechas en cliente). Las rutas visitadas quedan montadas en `<Activity hidden>` y sus efectos se limpian: los temporizadores deben basarse en timestamps (`rest_end_timestamp`), no en intervalos acumulados.
- El entreno activo (`/entreno`) va fuera del grupo `(tabs)` para ocultar la barra inferior.
- **Relojes**: usa `useNow(ms)` / `useToday()` de `src/hooks/use-clock.ts` (devuelven `null` en el prerender). Con `useSyncExternalStore`, `subscribe` y `getSnapshot` deben ser referencias estables: una función nueva en cada render re-suscribe y puede entrar en bucle (React #185).
- **Rutas estáticas**: todas las páginas son estáticas (los datos viven en IndexedDB). Parámetros como el id de rutina van en la query (`/gym/rutina?id=…`) y se leen en cliente dentro de `Suspense`, para que el service worker pueda servir la página offline.
- **Service worker**: código en `sw/service-worker.ts` (tsconfig propio), se empaqueta con `npm run build:sw` en `public/sw.js` (ignorado por git). Si añades una ruta, añádela a `ROUTES` en el SW para precachearla.
- **Gráficas**: Recharts con la paleta validada de `src/lib/constants.ts` (`CHART_SERIES`, `HEATMAP_RAMP`, `MUSCLE_RAMP`); cada gráfica tiene vista de tabla.

## Contrato de sincronización (implementado en `src/lib/sync/engine.ts`)

- `updated_at` en Postgres lo fija siempre un trigger (servidor) → cursor del pull incremental (`user_id, updated_at`).
- Las filas locales tienen `user_id = null`: al hacer push, asignar el id de la sesión (enviar `null` explícito anula el default `auth.uid()`).
- Las filas sembradas no pasan por la cola (`updated_at = 2000-01-01`): Supabase ya las tiene vía `seed_default_catalog`, y cualquier versión remota gana al hacer pull.
- El perfil local se crea con id aleatorio y el servidor crea otro en el alta (trigger `handle_new_user`): en el primer pull, adoptar el perfil del servidor.
- Postgres tiene FKs: el push debe respetar el orden padre → hijo (templates antes que template_exercises, sessions antes que sets, etc.).
- El catálogo base usa los mismos ids en todas las cuentas: en `exercises` y `side_quest_catalog` la clave es `(user_id, id)` (`CONFLICT_KEY` en el motor) y las FKs hacia ellas son compuestas, sin `RESTRICT` para no impedir el borrado de una cuenta.
- Recuperar la contraseña y borrar la cuenta usan `createTemporaryClient()` (sesión en memoria), nunca el cliente de la app. La clave secreta de Supabase no se usa en ningún sitio.
- Pull por tabla con cursor `(updated_at, id)` en `meta` (`sync_cursor:<tabla>`) y un solape de 60 s; las filas pendientes en `sync_queue` no se sobrescriben.
- La base local queda ligada a la primera cuenta que sincroniza (`meta.sync_user`); otra cuenta → estado `blocked`.
- Primer enlace con datos de usuario en local (cola) **y** en el servidor → estado `needs_choice`: no se mezcla hasta que el usuario elige combinar (`meta.sync_merge_approved`) o borrar lo local.
- La XP que llega por pull se marca como vista (`meta.seen_levels`) para no celebrar subidas de nivel de otro dispositivo.
