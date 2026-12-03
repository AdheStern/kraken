// src/domain/assets/assets-domain.test.ts
// Máquinas de estado, resumen de configuración y tramos del recorrido (AGENTS.md §2.12, §8).
import { describe, expect, it } from "vitest";
import {
  canTransitionAsset,
  canTransitionAssetRequest,
  canTransitionComponent,
} from "./asset-state-machine";
import { buildTrajectory, type Place } from "./build-trajectory";
import { pieceTypeRank } from "./piece-type-rank";
import {
  toConfigurationSummary,
  toSizeLabel,
} from "./to-configuration-summary";

describe("máquinas de estado", () => {
  it("solo da de baja lo que está en un almacén y BAJA es terminal", () => {
    expect(canTransitionAsset("EN_ALMACEN", "BAJA")).toBe(true);
    expect(canTransitionAsset("ASIGNADO", "BAJA")).toBe(false);
    expect(canTransitionAsset("BAJA", "EN_ALMACEN")).toBe(false);
    expect(canTransitionAsset("ASIGNADO", "EN_ALMACEN")).toBe(true);
  });

  it("una pieza instalada se retira antes de viajar o darse de baja", () => {
    expect(canTransitionComponent("INSTALADO", "EN_TRANSITO")).toBe(false);
    expect(canTransitionComponent("SUELTO", "INSTALADO")).toBe(true);
    expect(canTransitionComponent("BAJA", "SUELTO")).toBe(false);
  });
});

describe("toConfigurationSummary", () => {
  it("suma la RAM, lista los discos y muestra TB exactos", () => {
    const summary = toConfigurationSummary([
      { typeCode: "CPU", model: "Ryzen 7 7840U", capacityGb: null },
      { typeCode: "RAM", model: null, capacityGb: 16 },
      { typeCode: "RAM", model: null, capacityGb: 16 },
      { typeCode: "DISCO", model: null, capacityGb: 1024 },
      { typeCode: "DISCO", model: null, capacityGb: 500 },
      { typeCode: "BATERIA", model: "57 Wh", capacityGb: null },
    ]);
    expect(summary).toBe("Ryzen 7 7840U · 32 GB · Disco 1 TB + Disco 500 GB");
  });

  it("sin piezas queda vacío y 1536 GB sigue en GB", () => {
    expect(toConfigurationSummary([])).toBe("");
    expect(toSizeLabel(1536)).toBe("1536 GB");
  });

  it("omite un procesador sin modelo, la RAM sin capacidad y los discos sin capacidad", () => {
    const summary = toConfigurationSummary([
      { typeCode: "CPU", model: " ", capacityGb: null },
      { typeCode: "RAM", model: null, capacityGb: null },
      { typeCode: "DISCO", model: null, capacityGb: null },
    ]);
    expect(summary).toBe("");
  });
});

describe("buildTrajectory", () => {
  const lp: Place = { kind: "WAREHOUSE", id: "LP" };
  const ana: Place = { kind: "PERSON", id: "ana" };
  const t = (day: number) => new Date(Date.UTC(2026, 11, day));

  it("ordena por fecha, ignora repetir el mismo lugar y cierra con la baja", () => {
    expect(
      buildTrajectory([
        { at: t(5), to: lp },
        { at: t(1), to: lp },
        { at: t(3), to: ana },
        { at: t(9), to: null },
      ]),
    ).toEqual([
      { place: lp, from: t(1), until: t(3) },
      { place: ana, from: t(3), until: t(5) },
      { place: lp, from: t(5), until: t(9) },
    ]);
  });
});

describe("pieceTypeRank", () => {
  it("ordena procesador, RAM, disco, video, batería, cargador y deja al final lo desconocido", () => {
    const codes = ["OTRO", "CARGADOR", "GPU", "BATERIA", "DISCO", "CPU", "RAM"];
    expect(
      [...codes].sort((a, b) => pieceTypeRank(a) - pieceTypeRank(b)),
    ).toEqual(["CPU", "RAM", "DISCO", "GPU", "BATERIA", "CARGADOR", "OTRO"]);
  });
});

describe("solicitud de activo", () => {
  it("se decide pendiente, TI atiende o rechaza la aprobada y lo cerrado no vuelve", () => {
    expect(canTransitionAssetRequest("PENDIENTE", "APROBADA")).toBe(true);
    expect(canTransitionAssetRequest("PENDIENTE", "ATENDIDA")).toBe(false);
    expect(canTransitionAssetRequest("APROBADA", "RECHAZADA")).toBe(true);
    expect(canTransitionAssetRequest("APROBADA", "RETIRADA")).toBe(false);
    expect(canTransitionAssetRequest("ATENDIDA", "APROBADA")).toBe(false);
  });
});
