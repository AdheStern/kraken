// tests/canon/activos-01.test.ts
// Caso canónico ACTIVOS-01 (AGENTS.md §15.6): intercambio de RAM entre dos laptops en una operación de taller,
// configuración resultante, recorrido de las piezas y operaciones inválidas que se rechazan enteras.
// REGLA: no se edita sin cambiar antes la sección 15 de AGENTS.md (regla 13).
import { describe, expect, it } from "vitest";
import { buildTrajectory, type Place } from "@/domain/assets/build-trajectory";
import { toConfigurationSummary } from "@/domain/assets/to-configuration-summary";
import {
  validateWorkshopOperation,
  type WorkshopComponent,
  type WorkshopLocation,
} from "@/domain/assets/validate-workshop-operation";

const LAPTOP_SLOTS = { CPU: 1, RAM: 2, DISCO: 2, BATERIA: 1 };
const A: WorkshopLocation = { kind: "ASSET", id: "A" };
const B: WorkshopLocation = { kind: "ASSET", id: "B" };
const LP: WorkshopLocation = { kind: "WAREHOUSE", id: "LP" };

const ASSETS = [
  { id: "A", tag: "ACT-LP-00001", isDisposed: false, slots: LAPTOP_SLOTS },
  { id: "B", tag: "ACT-LP-00002", isDisposed: false, slots: LAPTOP_SLOTS },
];

type Piece = WorkshopComponent & {
  model: string | null;
  capacityGb: number | null;
};
const piece = (
  id: string,
  typeCode: string,
  location: WorkshopLocation,
  model: string | null,
  capacityGb: number | null,
): Piece => ({
  id,
  label: id,
  typeCode,
  typeName: typeCode,
  location,
  model,
  capacityGb,
});

const PIECES: Piece[] = [
  piece("C1", "CPU", A, "i5-1135G7", null),
  piece("R1", "RAM", A, null, 8),
  piece("D1", "DISCO", A, null, 256),
  piece("C2", "CPU", B, "i7-1255U", null),
  piece("R2", "RAM", B, null, 16),
  piece("R3", "RAM", B, null, 16),
  piece("D2", "DISCO", B, null, 512),
  piece("R4", "RAM", LP, null, 8),
];

const summaryOf = (place: WorkshopLocation, pieces: readonly Piece[]) =>
  toConfigurationSummary(
    pieces.filter(
      (p) => p.location.kind === place.kind && p.location.id === place.id,
    ),
  );

describe("ACTIVOS-01", () => {
  it("configuración antes de la operación", () => {
    expect(summaryOf(A, PIECES)).toBe("i5-1135G7 · 8 GB · Disco 256 GB");
    expect(summaryOf(B, PIECES)).toBe("i7-1255U · 32 GB · Disco 512 GB");
  });

  it("R2 de B a A y R1 de A al almacén: dos movimientos y la configuración resultante", () => {
    const result = validateWorkshopOperation({
      assets: ASSETS,
      components: PIECES,
      moves: [
        { componentId: "R2", from: B, to: A },
        { componentId: "R1", from: A, to: LP },
      ],
    });
    if (!result.ok) throw new Error(result.errors.join(" "));
    expect(result.moves.map((m) => [m.componentId, m.kind])).toEqual([
      ["R2", "INSTALACION"],
      ["R1", "RETIRO"],
    ]);
    const after = PIECES.map((p) => {
      const move = result.moves.find((m) => m.componentId === p.id);
      return move ? { ...p, location: move.to } : p;
    });
    expect(summaryOf(A, after)).toBe("i5-1135G7 · 16 GB · Disco 256 GB");
    expect(summaryOf(B, after)).toBe("i7-1255U · 16 GB · Disco 512 GB");
    expect(
      after.filter((p) => p.location.id === "LP").map((p) => p.id),
    ).toEqual(["R1", "R4"]);
  });

  it("recorrido de R2: B desde su alta hasta el 10/12/2026, después A", () => {
    const asPlace = (l: WorkshopLocation): Place => l;
    const alta = new Date("2026-03-02T14:00:00Z");
    const swap = new Date("2026-12-10T15:00:00Z");
    expect(
      buildTrajectory([
        { at: alta, to: asPlace(B) },
        { at: swap, to: asPlace(A) },
      ]),
    ).toEqual([
      { place: B, from: alta, until: swap },
      { place: A, from: swap, until: null },
    ]);
  });

  it("rechaza entera la operación que excede las ranuras de RAM de B", () => {
    const result = validateWorkshopOperation({
      assets: ASSETS,
      components: PIECES,
      moves: [{ componentId: "R4", from: LP, to: B }],
    });
    expect(result).toEqual({
      ok: false,
      errors: ["ACT-LP-00002: ranura RAM excedida (3 de 2)."],
    });
  });

  it("rechaza mover R3 «desde A», porque está en B", () => {
    const result = validateWorkshopOperation({
      assets: ASSETS,
      components: PIECES,
      moves: [{ componentId: "R3", from: A, to: LP }],
    });
    expect(result.ok).toBe(false);
  });
});
