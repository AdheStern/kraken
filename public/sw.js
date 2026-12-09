// public/sw.js
// Service worker de la PWA (decisión 2026-12-07): guarda solo archivos estáticos con hash y la página sin conexión,
// y muestra el push de la bandeja (decisión 2026-12-09): una etiqueta genérica que abre su enlace interno.
// REGLA: nunca guarda HTML, RSC, Server Actions ni /api; con costos y equipos compartidos, nada de la sesión
// queda en el dispositivo (AGENTS.md §0 regla 12).

const CACHE = "kraken-static-v2";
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

self.addEventListener("push", (event) => {
  const { title, body, url } = readPushPayload(event);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: url,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openInternal(event.notification.data?.url));
});

function readPushPayload(event) {
  const fallback = { title: "Kraken", body: "Tienes un aviso nuevo", url: "/" };
  try {
    return { ...fallback, ...event.data?.json() };
  } catch {
    return fallback;
  }
}

// TRAMPA: solo se abren rutas del mismo origen, aunque el servidor ya filtre el enlace.
async function openInternal(link) {
  const target = new URL(
    typeof link === "string" ? link : "/",
    self.location.origin,
  );
  const href =
    target.origin === self.location.origin ? target.href : self.location.origin;
  const windows = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  const open = windows.find(
    (client) => new URL(client.url).origin === self.location.origin,
  );
  if (!open) return self.clients.openWindow(href);
  await open.focus();
  return open.navigate(href).catch(() => self.clients.openWindow(href));
}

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
