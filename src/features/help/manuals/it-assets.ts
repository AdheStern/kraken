// src/features/help/manuals/it-assets.ts
// Manual de TI / Activos (AGENTS.md §2.12 inventario de activos). Crece con cada pantalla de F9.
import type { Manual } from "../types";

export const IT_ASSETS_MANUAL: Manual = {
  title: "TI / Activos",
  summary:
    "Llevas el inventario de equipos de uso interno: qué tiene cada persona, qué hay en cada almacén y qué piezas tiene cada laptop. Las pantallas se habilitan por etapas.",
  sections: [
    {
      heading: "Qué registras",
      steps: [
        "Cada equipo (laptop, monitor, teléfono…) lleva una etiqueta DIMA y está siempre en un almacén o con una persona.",
        "Las laptops y desktops tienen piezas con serial (procesador, RAM, disco, batería); el intercambio entre equipos se registra en una sola operación y queda en el historial de ambos.",
        "Los cables y accesorios sin serial se llevan por cantidad, por almacén y por persona.",
        "No ves los costos de compra: los ven Administración y el gerente general.",
      ],
    },
  ],
};
