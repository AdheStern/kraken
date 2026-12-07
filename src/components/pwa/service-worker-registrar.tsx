// src/components/pwa/service-worker-registrar.tsx
// Registra el service worker de la PWA (public/sw.js): guarda solo estáticos y la página sin conexión, nunca datos.
"use client";

import { useEffect } from "react";

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    // POR QUÉ: en desarrollo el SW guardaría chunks que el HMR reemplaza; solo se registra en el build.
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      // LIMITACIÓN: sin SW la app funciona igual; solo no se instala ni muestra la página sin conexión.
      .catch((error: unknown) =>
        console.warn("No se pudo registrar el service worker", error),
      );
  }, []);
  return null;
}
