// src/app/manifest.ts
// Manifiesto de la PWA (decisión 2026-12-07): Kraken se instala como app en Android, iOS, Windows, Linux y macOS.
// El proxy lo deja pasar sin sesión porque el navegador lo pide sin cookies.
import type { MetadataRoute } from "next";

// POR QUÉ: sin `shortcuts`; cada rol ve módulos distintos y un atajo fijo llevaría a una pantalla prohibida.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Kraken by DIMA",
    short_name: "Kraken",
    description:
      "Control de venta, horas, tickets e inventario de DIMA Ltda. en un solo lugar.",
    lang: "es-BO",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    background_color: "#f4f7fb",
    theme_color: "#0347a2",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
