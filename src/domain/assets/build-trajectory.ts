// src/domain/assets/build-trajectory.ts
// Convierte los movimientos de un activo o de una pieza en tramos «dónde estuvo, desde cuándo y hasta cuándo»
// para la línea de tiempo y el recorrido en carriles (AGENTS.md §2.12).

export type Place = { kind: "WAREHOUSE" | "PERSON" | "ASSET"; id: string };

// `to` null: la cosa salió de todo lugar (baja); cierra el último tramo.
export type PlaceChange = { at: Date; to: Place | null };

export type TrajectorySegment = {
  place: Place;
  from: Date;
  until: Date | null;
};

export function buildTrajectory(
  changes: readonly PlaceChange[],
): TrajectorySegment[] {
  const sorted = [...changes].sort((a, b) => a.at.getTime() - b.at.getTime());
  const segments: TrajectorySegment[] = [];
  for (const change of sorted) {
    const last = segments.at(-1);
    if (last && last.until === null) {
      if (change.to && samePlace(last.place, change.to)) continue;
      last.until = change.at;
    }
    if (change.to)
      segments.push({ place: change.to, from: change.at, until: null });
  }
  return segments;
}

function samePlace(a: Place, b: Place): boolean {
  return a.kind === b.kind && a.id === b.id;
}
