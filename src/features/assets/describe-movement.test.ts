// src/features/assets/describe-movement.test.ts
// Textos de la línea de tiempo de un equipo (AGENTS.md §2.12), vistos desde el equipo que se mira.
import { describe, expect, it } from "vitest";
import {
  describeMovement,
  type MovementFacts,
  type MovementPlace,
} from "./describe-movement";

const nowhere: MovementPlace = {
  warehouse: null,
  person: null,
  assetTag: null,
  assetId: null,
};
const lp: MovementPlace = { ...nowhere, warehouse: "Activos La Paz" };
const ana: MovementPlace = { ...nowhere, person: "Ana" };
const a: MovementPlace = { ...nowhere, assetTag: "ACT-LP-00001", assetId: "A" };
const b: MovementPlace = { ...nowhere, assetTag: "ACT-LP-00002", assetId: "B" };

const facts = (over: Partial<MovementFacts>): MovementFacts => ({
  kind: "ALTA",
  assetId: "A",
  piece: null,
  from: nowhere,
  to: nowhere,
  profileBefore: null,
  profileAfter: null,
  ...over,
});

describe("describeMovement", () => {
  it("alta, asignación y devolución del equipo", () => {
    expect(describeMovement(facts({ to: lp }), "A")).toEqual({
      title: "Alta",
      detail: "Activos La Paz",
    });
    expect(
      describeMovement(facts({ kind: "ASIGNACION", from: lp, to: ana }), "A")
        .title,
    ).toBe("Asignado a Ana");
    expect(
      describeMovement(facts({ kind: "DEVOLUCION", from: ana, to: lp }), "A"),
    ).toEqual({
      title: "Devuelto por Ana",
      detail: "Activos La Paz",
    });
  });

  it("una pieza que entra o sale, según el equipo que se mira (ACTIVOS-01)", () => {
    const swap = facts({
      kind: "INSTALACION",
      assetId: null,
      piece: "RAM 16 GB",
      from: b,
      to: a,
    });
    expect(describeMovement(swap, "A")).toEqual({
      title: "Se instaló RAM 16 GB",
      detail: "desde ACT-LP-00002",
    });
    expect(describeMovement(swap, "B")).toEqual({
      title: "Salió RAM 16 GB",
      detail: "hacia ACT-LP-00001",
    });
    const out = facts({
      kind: "RETIRO",
      assetId: null,
      piece: "RAM 8 GB",
      from: a,
      to: lp,
    });
    expect(describeMovement(out, "A")).toEqual({
      title: "Salió RAM 8 GB",
      detail: "hacia Activos La Paz",
    });
  });

  it("el alta lleva en una línea las piezas registradas con el equipo", () => {
    const alta = facts({
      to: lp,
      registeredPieces: ["Procesador i7-1255U", "Memoria RAM 16 GB"],
    });
    expect(describeMovement(alta, "A").detail).toBe(
      "Activos La Paz · con Procesador i7-1255U, Memoria RAM 16 GB",
    );
  });

  it("el cambio de ficha lista solo lo que cambió", () => {
    const change = facts({
      kind: "CAMBIO_FICHA",
      profileBefore: {
        operatingSystem: "Windows 10",
        isDomainJoined: false,
        antivirus: "X",
      },
      profileAfter: {
        operatingSystem: "Windows 11",
        isDomainJoined: true,
        antivirus: "X",
      },
    });
    expect(describeMovement(change, "A").detail).toBe(
      "Sistema operativo: Windows 10 → Windows 11 · En dominio: no → sí",
    );
  });

  it("el cambio de condición dice la nueva y la anterior", () => {
    const change = facts({
      kind: "CAMBIO_CONDICION",
      conditionBefore: "BUENO",
      conditionAfter: "DANO_LEVE",
    });
    expect(describeMovement(change, "A")).toEqual({
      title: "Condición: daño leve",
      detail: "antes: buen estado",
    });
  });

  it("el cambio de etiqueta dice la nueva y la anterior", () => {
    const change = facts({
      kind: "CAMBIO_ETIQUETA",
      tagBefore: "DIMA-00007",
      tagAfter: "DIMA-00123",
    });
    expect(describeMovement(change, "A")).toEqual({
      title: "Etiqueta cambiada a DIMA-00123",
      detail: "antes: DIMA-00007",
    });
  });
});
