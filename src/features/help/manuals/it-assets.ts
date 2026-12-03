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
    {
      heading: "Registrar un equipo",
      steps: [
        "Activos → Nuevo activo: elige la categoría y la ciudad; entra al almacén general de esa ciudad con la siguiente etiqueta (DIMA-00001); pégale la etiqueta impresa.",
        "Completa marca, modelo, serial y, en laptops y desktops, la ficha de TI (nombre del equipo, sistema operativo, dominio, cifrado, antivirus).",
        "Las piezas aparecen una fila por ranura: escribe el modelo del procesador y la capacidad y el serial de la RAM y los discos. Las filas vacías no se guardan.",
      ],
      link: { href: "/activos/nuevo", label: "Registrar un activo" },
    },
  ],
};
