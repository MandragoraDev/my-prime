/// <reference lib="webworker" />

/*
 * Service worker de Prime (offline-first). Se empaqueta con esbuild en
 * `public/sw.js` (scripts/build-sw.mts) y solo se registra en producción.
 *
 * - Navegaciones: red primero (con tiempo límite) y, sin conexión, el HTML de
 *   la ruta guardado en caché. Todas las rutas son estáticas (los datos viven
 *   en IndexedDB), así que el shell cacheado es una página completa.
 * - Peticiones RSC de Next: solo red. Si fallan, el router hace una navegación
 *   completa del navegador y la atiende la regla anterior.
 * - /_next/static: inmutable (hash en el nombre) → caché primero.
 * - Imágenes (catálogo en GitHub, Supabase Storage): stale-while-revalidate.
 */

declare const self: ServiceWorkerGlobalScope;
declare const __SW_VERSION__: string;

const VERSION = __SW_VERSION__;
const SHELL_CACHE = `prime-shell-${VERSION}`;
const STATIC_CACHE = "prime-static";
const IMAGE_CACHE = "prime-images";
const KEEP = new Set([SHELL_CACHE, STATIC_CACHE, IMAGE_CACHE]);

const ROUTES = [
  "/",
  "/habitos",
  "/gym",
  "/gym/ejercicios",
  "/gym/historial",
  "/gym/rutina",
  "/entreno",
  "/personaje",
  "/progreso",
  "/ajustes",
  "/recuperar",
  "/borrar-cuenta",
  "/privacidad",
];
const EXTRA_ASSETS = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/icons/casco-192.png",
  "/icons/casco-512.png",
  "/icons/casco-apple-180.png",
];

const MAX_STATIC = 600;
const MAX_IMAGES = 400;
const NAVIGATION_TIMEOUT_MS = 4000;

async function trim(cacheName: string, max: number): Promise<void> {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  // `keys()` respeta el orden de inserción: se descartan las más antiguas.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const shell = await caches.open(SHELL_CACHE);
      const assets = new Set<string>();

      await Promise.all(
        ROUTES.map(async (route) => {
          try {
            const response = await fetch(route, { cache: "no-store", credentials: "same-origin" });
            if (!response.ok) return;
            const html = await response.clone().text();
            await shell.put(route, response);
            for (const match of html.matchAll(/\/_next\/static\/[^"'\s)\\<>]+/g)) assets.add(match[0]);
          } catch {
            // Una ruta que falle no impide instalar el resto.
          }
        }),
      );
      await Promise.all(EXTRA_ASSETS.map((url) => shell.add(url).catch(() => undefined)));

      const statics = await caches.open(STATIC_CACHE);
      await Promise.all(
        [...assets].map(async (url) => {
          if (await statics.match(url)) return;
          await statics.add(url).catch(() => undefined);
        }),
      );
      await trim(STATIC_CACHE, MAX_STATIC);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith("prime-") && !KEEP.has(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

function isRscRequest(request: Request, url: URL): boolean {
  return request.headers.get("RSC") === "1" || url.searchParams.has("_rsc") || request.headers.has("Next-Router-Prefetch");
}

async function fromShell(pathname: string): Promise<Response | undefined> {
  const shell = await caches.open(SHELL_CACHE);
  return (await shell.match(pathname, { ignoreSearch: true })) ?? (await caches.match(pathname, { ignoreSearch: true }));
}

async function handleNavigation(request: Request, url: URL): Promise<Response> {
  const network = fetch(request).then(async (response) => {
    if (response.ok && response.type === "basic") {
      const shell = await caches.open(SHELL_CACHE);
      await shell.put(url.pathname, response.clone());
    }
    return response;
  });

  const timeout = new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), NAVIGATION_TIMEOUT_MS));
  try {
    const fast = await Promise.race([network, timeout]);
    if (fast) return fast;
    // Red lenta: si hay copia local se usa; si no, se sigue esperando a la red.
    return (await fromShell(url.pathname)) ?? (await network);
  } catch {
    const cached = (await fromShell(url.pathname)) ?? (await fromShell("/"));
    return cached ?? new Response("Sin conexión", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}

async function cacheFirst(request: Request, cacheName: string): Promise<Response> {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(
  request: Request,
  cacheName: string,
  event: FetchEvent,
  load: () => Promise<Response>,
  max?: number,
): Promise<Response> {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  const refresh = load()
    .then(async (response) => {
      // Las respuestas opacas no se guardan: Chrome las contabiliza con ~7 MB de cuota cada una.
      if (response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
        if (max) await trim(cacheName, max);
      }
      return response;
    })
    .catch(() => undefined);
  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }
  return (await refresh) ?? Response.error();
}

/** Las imágenes llegan como `no-cors`; se piden con CORS para poder cachearlas (GitHub y Supabase lo permiten). */
async function loadImage(request: Request): Promise<Response> {
  try {
    return await fetch(request.url, { mode: "cors", credentials: "omit" });
  } catch {
    return fetch(request);
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return;

  if (request.mode === "navigate") {
    if (url.origin === self.location.origin) event.respondWith(handleNavigation(request, url));
    return;
  }

  if (request.destination === "image" && !url.pathname.startsWith("/_next/")) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE, event, () => loadImage(request), MAX_IMAGES));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (isRscRequest(request, url)) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC_CACHE));
    return;
  }

  if (url.pathname === "/sw.js" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) return;

  // Resto de recursos propios (manifest, iconos…).
  event.respondWith(staleWhileRevalidate(request, SHELL_CACHE, event, () => fetch(request)));
});

export {};
