// public/sw.js
// Service worker de la PWA (decisión 2026-12-07): guarda solo archivos estáticos con hash y la página sin conexión.
// REGLA: nunca guarda HTML, RSC, Server Actions ni /api; con costos y equipos compartidos, nada de la sesión
// queda en el dispositivo (AGENTS.md §0 regla 12).

const CACHE = "kraken-static-v1";
const OFFLINE_URL = "/offline.html";
const PRECACHE = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];
const MAX_ENTRIES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  if (isStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

// POR QUÉ: los archivos de /_next/static llevan hash en el nombre; una versión nueva usa otros y nunca envejecen.
function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") || pathname.startsWith("/icons/")
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    await trimCache(cache);
  }
  return response;
}

async function trimCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_ENTRIES;
  for (let index = 0; index < excess; index++) {
    if (!PRECACHE.includes(new URL(keys[index].url).pathname)) {
      await cache.delete(keys[index]);
    }
  }
}
