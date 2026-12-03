// src/features/assets/queries/to-anatomy-slots.ts
// Ranuras de la anatomía de un equipo: una casilla por cada lugar de la categoría, ocupada por su pieza o libre,
// en orden de lectura (procesador, RAM, disco, batería) (AGENTS.md §2.12).
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { AnatomySlot } from "../types";

const ORDER = ["CPU", "RAM", "DISCO", "BATERIA"];
const rank = (code: string) => {
  const index = ORDER.indexOf(code);
  return index === -1 ? ORDER.length : index;
};

type Slot = { maxCount: number; componentType: { code: string; name: string } };

export type PieceFacts = {
  id: string;
  typeCode: string;
  typeName: string;
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
};

export function toAnatomySlots(
  slots: readonly Slot[],
  pieces: readonly PieceFacts[],
): AnatomySlot[] {
  const sorted = [...slots].sort(
    (a, b) => rank(a.componentType.code) - rank(b.componentType.code),
  );
  const placed = new Set<string>();
  const result: AnatomySlot[] = [];
  for (const slot of sorted) {
    const ofType = pieces.filter((p) => p.typeCode === slot.componentType.code);
    for (
      let index = 0;
      index < Math.max(slot.maxCount, ofType.length);
      index++
    ) {
      const piece = ofType[index] ?? null;
      if (piece) placed.add(piece.id);
      result.push(toSlot(slot.componentType, index, piece));
    }
  }
  // TRAMPA: una pieza cuyo tipo salió de la categoría igual se muestra, para no esconder lo instalado.
  for (const piece of pieces.filter((p) => !placed.has(p.id)))
    result.push(
      toSlot({ code: piece.typeCode, name: piece.typeName }, 0, piece),
    );
  return result;
}

function toSlot(
  type: { code: string; name: string },
  index: number,
  piece: PieceFacts | null,
): AnatomySlot {
  return {
    key: `${type.code}-${index}`,
    typeCode: type.code,
    typeName: type.name,
    piece: piece
      ? { id: piece.id, label: pieceValue(piece), serial: piece.serial }
      : null,
  };
}

// Lo que se lee en la casilla: la capacidad en RAM y disco, el modelo en el resto.
function pieceValue(piece: PieceFacts): string {
  if (piece.capacityGb) return toSizeLabel(piece.capacityGb);
  return piece.model ?? "Sin modelo";
}
