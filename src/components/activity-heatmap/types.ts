// src/components/activity-heatmap/types.ts
// Datos que recibe el calendario de actividad, ya listos para mostrar: el componente no calcula ni consulta nada.

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

// tip null: un día que aún no llegó; se dibuja vacío y sin globo.
export type HeatDay = { date: string; level: HeatLevel; tip: string | null };

export type RankingEntry = { id: string; name: string; detail: string };
