// src/domain/dashboards/asset-fleet.test.ts
// Indicadores del parque de activos (AGENTS.md §2.12, §6): sin los dados de baja, ficha de TI en riesgo solo en
// equipos que la llevan, origen de la ficha, cumplimiento y última conexión, garantías, antigüedad y solicitudes pendientes.
import { describe, expect, it } from "vitest";
import { type FleetAsset, summarizeAssetFleet } from "./asset-fleet";

const asset = (over: Partial<FleetAsset>): FleetAsset => ({
  status: "ASIGNADO",
  categoryName: "Laptop",
  cityName: "La Paz",
  hasItProfile: true,
  isDomainJoined: true,
  isDiskEncrypted: true,
  profileSource: "MANUAL",
  isCompliant: null,
  antivirusTone: null,
  purchasedOn: null,
  warrantyUntil: null,
  lastSeenOn: null,
  isReceiptPending: false,
  ...over,
});

const TODAY = "2026-12-03";

describe("summarizeAssetFleet", () => {
  it("cuenta por estado, tipo y ciudad sin los dados de baja", () => {
    const summary = summarizeAssetFleet(
      [
        asset({}),
        asset({ status: "EN_ALMACEN", cityName: "Santa Cruz" }),
        asset({
          status: "EN_TRANSITO",
          categoryName: "Monitor",
          hasItProfile: false,
        }),
        asset({ status: "BAJA" }),
      ],
      [],
      TODAY,
    );
    expect(summary).toMatchObject({
      total: 3,
      assigned: 1,
      inStock: 1,
      inTransitOrRepair: 1,
    });
    expect(summary.byCategory).toEqual([
      { label: "Laptop", count: 2 },
      { label: "Monitor", count: 1 },
    ]);
    expect(summary.byCity[0]).toEqual({ label: "La Paz", count: 2 });
  });

  it("marca la ficha de TI en riesgo solo donde aplica y sin contar el «sin dato»", () => {
    const summary = summarizeAssetFleet(
      [
        asset({ isDomainJoined: false, isDiskEncrypted: false }),
        asset({ isDomainJoined: null, isDiskEncrypted: null }),
        asset({ hasItProfile: false, isDomainJoined: false }),
      ],
      [],
      TODAY,
    );
    expect(summary.outOfDomain).toBe(1);
    expect(summary.unencrypted).toBe(1);
  });

  it("cuenta el origen de la ficha, los que no cumplen y los sin conectarse en más de 30 días", () => {
    const summary = summarizeAssetFleet(
      [
        asset({
          profileSource: "INTUNE",
          isCompliant: false,
          antivirusTone: "bad",
          lastSeenOn: "2026-11-02",
        }),
        asset({
          profileSource: "INTUNE",
          isCompliant: true,
          antivirusTone: "ok",
          lastSeenOn: "2026-11-03",
        }),
        asset({ profileSource: "ENTRA", lastSeenOn: "2026-12-02" }),
        asset({}),
        asset({ hasItProfile: false, isCompliant: false }),
        asset({ status: "BAJA", profileSource: "INTUNE" }),
      ],
      [],
      TODAY,
    );
    expect(summary.byProfileSource).toEqual([
      { label: "Intune", count: 2 },
      { label: "Entra", count: 1 },
      { label: "Manual", count: 1 },
    ]);
    expect(summary.nonCompliant).toBe(1);
    expect(summary.antivirusIssues).toBe(1);
    expect(summary.staleDevices).toBe(1);
  });

  it("garantías vencidas y por vencer en 90 días, antigüedad y solicitudes pendientes", () => {
    const summary = summarizeAssetFleet(
      [
        asset({ warrantyUntil: "2026-11-30", purchasedOn: "2022-01-10" }),
        asset({ warrantyUntil: "2027-02-01", purchasedOn: "2026-06-01" }),
        asset({
          warrantyUntil: "2028-01-01",
          purchasedOn: "2024-12-01",
          isReceiptPending: true,
        }),
      ],
      ["2026-11-20", "2026-12-01"],
      TODAY,
    );
    expect(summary.warrantyExpired).toBe(1);
    expect(summary.warrantyEndingSoon).toBe(1);
    expect(summary.age.map((b) => b.count)).toEqual([1, 0, 1, 0, 1, 0]);
    expect(summary.receiptsPending).toBe(1);
    expect(summary).toMatchObject({
      pendingRequests: 2,
      oldestRequestDays: 13,
    });
  });

  it("agrupa los equipos sin ciudad y ordena los empates por nombre", () => {
    const summary = summarizeAssetFleet(
      [
        asset({ cityName: null, categoryName: "Monitor" }),
        asset({ cityName: "Cochabamba", categoryName: "Desktop" }),
      ],
      [],
      TODAY,
    );
    expect(summary.byCity.map((c) => c.label)).toEqual([
      "Cochabamba",
      "Sin ciudad",
    ]);
    expect(summary.byCategory.map((c) => c.label)).toEqual([
      "Desktop",
      "Monitor",
    ]);
    expect(summary.oldestRequestDays).toBeNull();
  });
});
