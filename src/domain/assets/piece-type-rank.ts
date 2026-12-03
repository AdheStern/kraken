// src/domain/assets/piece-type-rank.ts
// Orden de lectura de las piezas de un equipo: procesador, RAM, disco, video, batería, cargador y después el resto
// (AGENTS.md §2.12). Lo usan el alta, la anatomía y la mesa de taller.

const ORDER = ["CPU", "RAM", "DISCO", "GPU", "BATERIA", "CARGADOR"];

export function pieceTypeRank(typeCode: string): number {
  const rank = ORDER.indexOf(typeCode);
  return rank === -1 ? ORDER.length : rank;
}
