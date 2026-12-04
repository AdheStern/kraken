// src/server/assets/device-sync/graph-device-mapping.test.ts
// Lectura de las respuestas de Graph de Intune y Entra (AGENTS.md §2.12): ids de Entra por deviceId, tipo de unión,
// cumplimiento, rellenos vacíos y paginación.
import { describe, expect, it } from "vitest";
import entra from "./fixtures/entra-devices.json";
import intune from "./fixtures/intune-managed-devices.json";
import {
  parseGraphPage,
  toDefenderStatus,
  toEntraDevice,
  toIntuneDevice,
  toMemoryMb,
} from "./graph-device-mapping";

describe("toEntraDevice", () => {
  it("usa el deviceId como id y traduce el tipo de unión", () => {
    const [hybrid, phone] = entra.value.map(toEntraDevice);
    expect(hybrid).toMatchObject({
      source: "ENTRA",
      id: "a1b2c3d4-0000-4000-8000-0000000000e1",
      name: "LPZ-LT-0042",
      joinType: "HIBRIDO",
      isEncrypted: null,
      lastSeenAt: "2026-12-02T13:59:40Z",
    });
    expect(phone).toMatchObject({ joinType: "REGISTRADO", lastSeenAt: null });
  });

  it("unido solo a Entra y un tipo desconocido", () => {
    const base = entra.value[0];
    expect(toEntraDevice({ ...base, trustType: "AzureAd" }).joinType).toBe(
      "ENTRA",
    );
    expect(toEntraDevice({ ...base, trustType: null }).joinType).toBeNull();
  });
});

describe("toIntuneDevice", () => {
  const joins = new Map([
    ["a1b2c3d4-0000-4000-8000-0000000000e1", "HIBRIDO" as const],
  ]);

  it("toma el tipo de unión de su objeto de Entra y limpia el serial", () => {
    expect(toIntuneDevice(intune.value[0], joins)).toEqual({
      source: "INTUNE",
      id: "6f1c1d2e-0000-4000-8000-000000000001",
      entraDeviceId: "a1b2c3d4-0000-4000-8000-0000000000e1",
      name: "LPZ-LT-0042",
      serial: "5CG1234XYZ",
      operatingSystem: "Windows 11",
      osVersion: "10.0.22631.4460",
      joinType: "HIBRIDO",
      isEncrypted: true,
      isCompliant: true,
      lastSeenAt: "2026-12-02T14:05:11Z",
      primaryUser: "Ana.Perez@dima.com.bo",
      hardware: {
        manufacturer: "HP",
        model: "HP EliteBook 840 G8 Notebook PC",
        memoryMb: null,
        storageGb: 255,
      },
      defender: null,
    });
  });

  it("sin objeto de Entra, sin sincronizar y con campos vacíos deja null", () => {
    expect(toIntuneDevice(intune.value[1], joins)).toMatchObject({
      entraDeviceId: null,
      name: null,
      serial: null,
      joinType: null,
      isCompliant: null,
      lastSeenAt: null,
      primaryUser: null,
      operatingSystem: "Windows 10",
      hardware: {
        manufacturer: null,
        model: null,
        memoryMb: null,
        storageGb: null,
      },
    });
  });

  it("la RAM llega aparte; un 0 es sin dato", () => {
    const memory = toMemoryMb;
    expect(memory({ physicalMemoryInBytes: 17_179_869_184 })).toBe(16_384);
    expect(memory({ physicalMemoryInBytes: 0 })).toBeNull();
    expect(memory({})).toBeNull();
  });

  it("lee el estado de Defender", () => {
    expect(
      toDefenderStatus({
        malwareProtectionEnabled: true,
        realTimeProtectionEnabled: true,
        deviceState: "clean",
        quickScanOverdue: true,
        signatureUpdateOverdue: false,
        signatureVersion: "1.463.601.0",
        lastQuickScanDateTime: "2026-11-10T12:57:15Z",
        lastFullScanDateTime: null,
        lastReportedDateTime: "2026-12-04T15:47:41.6093088Z",
        tamperProtectionEnabled: true,
      }),
    ).toEqual({
      isProtectionEnabled: true,
      isRealTimeEnabled: true,
      threatState: "clean",
      isSignatureOverdue: false,
      isQuickScanOverdue: true,
      signatureVersion: "1.463.601.0",
      lastQuickScanAt: "2026-11-10T12:57:15Z",
      reportedAt: "2026-12-04T15:47:41.6093088Z",
    });
  });

  it("en período de gracia ya incumple", () => {
    const grace = { ...intune.value[0], complianceState: "inGracePeriod" };
    expect(toIntuneDevice(grace, joins).isCompliant).toBe(false);
  });
});

describe("parseGraphPage", () => {
  it("devuelve los elementos y el enlace de la página siguiente", () => {
    expect(parseGraphPage(intune).nextLink).toContain("$skiptoken=abc");
    expect(parseGraphPage(entra)).toMatchObject({ nextLink: null });
    expect(() => parseGraphPage({ error: { code: "Forbidden" } })).toThrow();
  });
});
