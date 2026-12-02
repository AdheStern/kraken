// src/domain/assets/validate-workshop-operation.test.ts
// Bordes de la operación de taller (AGENTS.md §2.12); el caso principal es ACTIVOS-01 en tests/canon.
import { describe, expect, it } from "vitest";
import {
  validateWorkshopOperation,
  type WorkshopInput,
  type WorkshopLocation,
} from "./validate-workshop-operation";

const A: WorkshopLocation = { kind: "ASSET", id: "A" };
const M: WorkshopLocation = { kind: "ASSET", id: "M" };
const LP: WorkshopLocation = { kind: "WAREHOUSE", id: "LP" };
const SC: WorkshopLocation = { kind: "WAREHOUSE", id: "SC" };

const base: WorkshopInput = {
  assets: [
    { id: "A", tag: "ACT-1", isDisposed: false, slots: { RAM: 2 } },
    { id: "M", tag: "ACT-2", isDisposed: true, slots: { RAM: 2 } },
  ],
  components: [
    { id: "R1", label: "R1", typeCode: "RAM", typeName: "RAM", location: LP },
    { id: "R2", label: "R2", typeCode: "RAM", typeName: "RAM", location: M },
    { id: "G1", label: "G1", typeCode: "GPU", typeName: "GPU", location: LP },
  ],
  moves: [],
};

const run = (moves: WorkshopInput["moves"]) =>
  validateWorkshopOperation({ ...base, moves });

describe("validateWorkshopOperation", () => {
  it("exige al menos un movimiento", () => {
    expect(run([]).ok).toBe(false);
  });

  it("instala una pieza suelta en un equipo con ranura libre", () => {
    expect(run([{ componentId: "R1", from: LP, to: A }])).toEqual({
      ok: true,
      moves: [{ componentId: "R1", from: LP, to: A, kind: "INSTALACION" }],
    });
  });

  it("no admite un tipo sin ranura en la categoría", () => {
    expect(run([{ componentId: "G1", from: LP, to: A }])).toEqual({
      ok: false,
      errors: ["ACT-1: no admite GPU."],
    });
  });

  it("no toca un equipo dado de baja", () => {
    const result = run([{ componentId: "R2", from: M, to: LP }]);
    expect(result).toEqual({
      ok: false,
      errors: ["ACT-2: está dado de baja."],
    });
  });

  it("rechaza almacén a almacén, el mismo lugar y una pieza repetida", () => {
    expect(run([{ componentId: "R1", from: LP, to: SC }]).ok).toBe(false);
    expect(run([{ componentId: "R1", from: LP, to: LP }]).ok).toBe(false);
    const repeated = run([
      { componentId: "R1", from: LP, to: A },
      { componentId: "R1", from: LP, to: A },
    ]);
    expect(repeated.ok).toBe(false);
  });

  it("rechaza una pieza o un equipo que no existen", () => {
    expect(run([{ componentId: "X", from: LP, to: A }]).ok).toBe(false);
    const ghost = { kind: "ASSET" as const, id: "Z" };
    expect(run([{ componentId: "R1", from: LP, to: ghost }]).ok).toBe(false);
  });
});
