// src/domain/assets/device-sync/device-sync.test.ts
// Enlace de dispositivos de Intune y Entra con los activos y diferencia de la ficha de TI (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import type { DirectoryDevice, LinkableAsset } from "./device-sync-types";
import { diffItProfile, toSyncedProfile } from "./diff-it-profile";
import { matchDevices, normalizeSerial } from "./match-devices";

const NOW = new Date("2026-12-03T12:00:00Z");
const daysAgo = (n: number) =>
  new Date(NOW.getTime() - n * 86_400_000).toISOString();

const device = (over: Partial<DirectoryDevice>): DirectoryDevice => ({
  source: "INTUNE",
  id: "d1",
  entraDeviceId: null,
  name: null,
  serial: null,
  operatingSystem: "Windows",
  osVersion: "10.0.22631",
  joinType: "HIBRIDO",
  isEncrypted: true,
  isCompliant: true,
  lastSeenAt: daysAgo(1),
  primaryUser: null,
  hardware: null,
  defender: null,
  ...over,
});
const entra = (over: Partial<DirectoryDevice>) =>
  device({ source: "ENTRA", isEncrypted: null, isCompliant: null, ...over });
const asset = (over: Partial<LinkableAsset>): LinkableAsset => ({
  id: "a1",
  serial: null,
  hostname: null,
  intuneDeviceId: null,
  entraDeviceId: null,
  ...over,
});

describe("matchDevices", () => {
  it("enlaza Intune por serial sin importar espacios ni mayúsculas", () => {
    const result = matchDevices(
      [asset({ serial: "5cg 1234-xyz" })],
      [device({ serial: "5CG1234XYZ" })],
      [],
      NOW,
    );
    expect(result.links).toMatchObject([{ assetId: "a1", isNew: true }]);
    expect(result.unlinked).toEqual([]);
  });

  it("sigue por el id guardado aunque el equipo cambie de nombre y serial", () => {
    const result = matchDevices(
      [asset({ intuneDeviceId: "d1", serial: "OTRO" })],
      [device({ serial: "NUEVO", name: "LAPTOP-RENOMBRADA" })],
      [],
      NOW,
    );
    expect(result.links).toMatchObject([{ assetId: "a1", isNew: false }]);
  });

  it("no enlaza seriales de relleno ni seriales repetidos en dos activos", () => {
    const result = matchDevices(
      [asset({ id: "a1", serial: "X1" }), asset({ id: "a2", serial: "x1" })],
      [
        device({ id: "d1", serial: "To be filled by O.E.M." }),
        device({ id: "d2", serial: "X1" }),
      ],
      [],
      NOW,
    );
    expect(result.links).toEqual([]);
    expect(result.unlinked.map((u) => [u.device.id, u.reason])).toEqual([
      ["d1", "SIN_COINCIDENCIA"],
      ["d2", "VARIAS_COINCIDENCIAS"],
    ]);
  });

  it("no cuenta dos veces el objeto de Entra de un equipo que está en Intune", () => {
    const result = matchDevices(
      [asset({ serial: "X1", hostname: "PC-01" })],
      [device({ serial: "X1", entraDeviceId: "e1" })],
      [entra({ id: "e1", name: "PC-01" })],
      NOW,
    );
    expect(result.links).toHaveLength(1);
    expect(result.links[0].device.source).toBe("INTUNE");
    expect(result.unlinked).toEqual([]);
  });

  it("enlaza Entra por nombre solo si no está en Intune e ignora los solo registrados", () => {
    const result = matchDevices(
      [
        asset({ id: "a1", hostname: "pc-01" }),
        asset({ id: "a2", hostname: "CEL" }),
      ],
      [],
      [
        entra({ id: "e1", name: "PC-01" }),
        entra({ id: "e2", name: "CEL", joinType: "REGISTRADO" }),
      ],
      NOW,
    );
    expect(result.links).toMatchObject([{ assetId: "a1", isNew: true }]);
    expect(result.unlinked).toEqual([]);
  });

  it("con dos objetos de Entra del mismo nombre toma el más reciente, salvo que ambos estén en uso", () => {
    const old = entra({ id: "e-old", name: "PC-01", lastSeenAt: daysAgo(60) });
    const fresh = entra({ id: "e-new", name: "PC-01", lastSeenAt: daysAgo(2) });
    const one = matchDevices(
      [asset({ hostname: "PC-01" })],
      [],
      [old, fresh],
      NOW,
    );
    expect(one.links[0].device.id).toBe("e-new");

    const busy = entra({ id: "e-busy", name: "PC-01", lastSeenAt: daysAgo(5) });
    const two = matchDevices(
      [asset({ hostname: "PC-01" })],
      [],
      [busy, fresh],
      NOW,
    );
    expect(two.links).toEqual([]);
    expect(two.unlinked.map((u) => u.reason)).toEqual([
      "VARIAS_COINCIDENCIAS",
      "VARIAS_COINCIDENCIAS",
    ]);
  });

  it("deja fuera los objetos de Entra sin uso en 90 días", () => {
    const result = matchDevices(
      [],
      [],
      [entra({ name: "VIEJA", lastSeenAt: daysAgo(200) })],
      NOW,
    );
    expect(result.unlinked).toEqual([]);
  });

  it("un equipo que se inscribe en Intune pasa de Entra a Intune", () => {
    const result = matchDevices(
      [asset({ serial: "X1", entraDeviceId: "e1" })],
      [device({ serial: "X1", entraDeviceId: "e1" })],
      [entra({ id: "e1", name: "PC-01" })],
      NOW,
    );
    expect(result.links).toMatchObject([
      { assetId: "a1", isNew: true, device: { source: "INTUNE" } },
    ]);
  });
});

describe("normalizeSerial", () => {
  it("quita separadores y descarta rellenos", () => {
    expect(normalizeSerial(" 5cg-12.34 ")).toBe("5CG1234");
    expect(normalizeSerial("Default string")).toBeNull();
    expect(normalizeSerial(null)).toBeNull();
  });
});

describe("toSyncedProfile y diffItProfile", () => {
  const current = {
    hostname: "PC-01",
    operatingSystem: "Windows",
    osVersion: "10.0.19045",
    isDomainJoined: null,
    isDiskEncrypted: false,
    antivirus: null,
  };

  it("Intune trae cifrado; híbrido es dominio; solo devuelve lo que cambió", () => {
    const next = toSyncedProfile(
      device({ name: "PC-01", osVersion: "10.0.22631" }),
      current,
    );
    expect(diffItProfile(current, next)).toEqual({
      before: {
        osVersion: "10.0.19045",
        isDomainJoined: null,
        isDiskEncrypted: false,
      },
      after: {
        osVersion: "10.0.22631",
        isDomainJoined: true,
        isDiskEncrypted: true,
      },
    });
  });

  it("Entra no toca el cifrado y unido solo a Entra no es dominio", () => {
    const next = toSyncedProfile(
      entra({ name: "PC-01", joinType: "ENTRA", osVersion: "10.0.19045" }),
      current,
    );
    expect(next.isDiskEncrypted).toBe(false);
    expect(diffItProfile(current, next)).toEqual({
      before: { isDomainJoined: null },
      after: { isDomainJoined: false },
    });
  });

  it("con estado de Defender en Intune, el antivirus es Defender; sin él, queda el que había", () => {
    const status = {
      isProtectionEnabled: true,
      isRealTimeEnabled: true,
      threatState: "clean",
      isSignatureOverdue: false,
      isQuickScanOverdue: false,
      signatureVersion: null,
      lastQuickScanAt: null,
      reportedAt: null,
    };
    const manual = { ...current, antivirus: "Otro" };
    expect(
      toSyncedProfile(device({ defender: status }), manual).antivirus,
    ).toBe("Microsoft Defender Antivirus");
    expect(toSyncedProfile(device({}), manual).antivirus).toBe("Otro");
  });

  it("sin cambios no hay movimiento", () => {
    const same = toSyncedProfile(
      entra({
        name: "PC-01",
        joinType: null,
        operatingSystem: null,
        osVersion: null,
      }),
      current,
    );
    expect(diffItProfile(current, same)).toBeNull();
  });
});
