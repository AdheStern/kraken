// tests/integration/assets-device-sync.int.test.ts
// Sincronización de la ficha de TI con Intune y Entra (AGENTS.md §2.12) con un directorio falso: enlace por serial,
// CAMBIO_FICHA sin actor, pasada sin cambios, lista de sin enlazar, paso de Entra a Intune y una sola pasada a la vez.
import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { DirectoryDevice } from "@/domain/assets/device-sync/device-sync-types";
import type { DeviceDirectory } from "@/server/assets/device-sync/device-directory";
import { syncDevices } from "@/server/assets/device-sync/sync-devices";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const NOW = new Date("2026-12-03T07:00:00Z");
const clock = { now: () => NOW };
const DEFENDER = {
  isProtectionEnabled: true,
  isRealTimeEnabled: true,
  threatState: "clean",
  isSignatureOverdue: false,
  isQuickScanOverdue: false,
  signatureVersion: "1.463.592.0",
  lastQuickScanAt: "2026-12-03T06:50:46Z",
  reportedAt: "2026-12-03T06:55:00Z",
};
const code = () => randomUUID().slice(0, 8).toUpperCase();

function device(over: Partial<DirectoryDevice>): DirectoryDevice {
  return {
    source: "INTUNE",
    id: randomUUID(),
    entraDeviceId: null,
    name: null,
    serial: null,
    operatingSystem: "Windows",
    osVersion: "10.0.22631",
    joinType: "HIBRIDO",
    isEncrypted: true,
    isCompliant: true,
    lastSeenAt: "2026-12-02T14:00:00Z",
    primaryUser: null,
    hardware: null,
    defender: null,
    ...over,
  };
}

function directory(
  intune: DirectoryDevice[],
  entra: DirectoryDevice[] = [],
): DeviceDirectory {
  return {
    name: "falso",
    listIntuneDevices: async () => intune,
    listEntraDevices: async () => entra,
    readIntuneDetails: async () => ({ memoryMb: 16_384, defender: DEFENDER }),
  };
}

async function laptop(over: { custodianId?: string } = {}) {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Laptop ${code()}`, hasItProfile: true },
  });
  return db.asset.create({
    data: {
      tag: `DIMA-${code()}`,
      categoryId: category.id,
      serial: `SN-${code()}`,
      ...(over.custodianId
        ? { status: "ASIGNADO", custodianId: over.custodianId }
        : { status: "EN_ALMACEN", warehouseId: warehouse.id }),
      operatingSystem: "Windows",
      osVersion: "10.0.19045",
    },
  });
}

const fichaMoves = (assetId: string) =>
  db.assetMovement.findMany({
    where: { assetId, kind: "CAMBIO_FICHA" },
    include: { operation: true },
  });

// POR QUÉ: la lista de sin enlazar es global; cada prueba parte de un catálogo de activos que no choca con otro.
beforeEach(async () => {
  await db.unlinkedDevice.deleteMany({});
});

describe("syncDevices", () => {
  it("enlaza por serial, guarda ids y fuente, y registra un CAMBIO_FICHA sin actor", async () => {
    const asset = await laptop();
    const intune = device({
      serial: asset.serial?.toLowerCase(),
      name: "LPZ-LT-01",
      entraDeviceId: randomUUID(),
      hardware: {
        manufacturer: "HP",
        model: "EliteBook 840 G8",
        memoryMb: null,
        storageGb: 254,
      },
    });
    const result = await syncDevices(db, directory([intune]), clock);
    expect(result).toMatchObject({ updated: 1, failed: 0 });
    const saved = await db.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(saved).toMatchObject({
      intuneDeviceId: intune.id,
      entraDeviceId: intune.entraDeviceId,
      profileSource: "INTUNE",
      hostname: "LPZ-LT-01",
      isDomainJoined: true,
      isDiskEncrypted: true,
      isCompliant: true,
      profileReadAt: NOW,
      reportedManufacturer: "HP",
      reportedMemoryMb: 16_384,
      reportedStorageGb: 254,
      antivirus: "Microsoft Defender Antivirus",
      defenderStatus: DEFENDER,
    });
    const moves = await fichaMoves(asset.id);
    expect(moves).toHaveLength(1);
    expect(moves[0].operation).toMatchObject({
      kind: "FICHA",
      actorId: null,
      reason: "Sincronización con Intune",
    });
    expect(moves[0].profileBefore).toMatchObject({ osVersion: "10.0.19045" });

    await syncDevices(db, directory([{ ...intune, serial: "OTRO" }]), clock);
    expect(await fichaMoves(asset.id)).toHaveLength(1);
    const run = await db.deviceSync.findFirstOrThrow({
      orderBy: { startedAt: "desc" },
    });
    expect(run).toMatchObject({ error: null });
    expect(run.finishedAt).not.toBeNull();
  });

  it("reemplaza la lista de sin enlazar en cada pasada", async () => {
    const stray = device({ serial: `NADIE-${code()}` });
    await syncDevices(db, directory([stray]), clock);
    expect(await db.unlinkedDevice.findMany()).toMatchObject([
      { externalId: stray.id, source: "INTUNE", reason: "SIN_COINCIDENCIA" },
    ]);
    const other = device({ serial: `NADIE-${code()}` });
    await syncDevices(db, directory([other]), clock);
    const rows = await db.unlinkedDevice.findMany();
    expect(rows.map((r) => r.externalId)).toEqual([other.id]);
  });

  it("un equipo de Entra que se inscribe en Intune pasa a Intune", async () => {
    const asset = await laptop();
    const hostname = `PC-${code()}`;
    await db.asset.update({ where: { id: asset.id }, data: { hostname } });
    const entraId = randomUUID();
    const entra = device({
      source: "ENTRA",
      id: entraId,
      name: hostname,
      isEncrypted: null,
      isCompliant: null,
    });
    await syncDevices(db, directory([], [entra]), clock);
    expect(
      await db.asset.findUniqueOrThrow({ where: { id: asset.id } }),
    ).toMatchObject({
      entraDeviceId: entraId,
      profileSource: "ENTRA",
      intuneDeviceId: null,
    });
    const intune = device({
      serial: asset.serial,
      entraDeviceId: entraId,
      name: hostname,
    });
    await syncDevices(db, directory([intune], [entra]), clock);
    expect(
      await db.asset.findUniqueOrThrow({ where: { id: asset.id } }),
    ).toMatchObject({
      intuneDeviceId: intune.id,
      entraDeviceId: entraId,
      profileSource: "INTUNE",
      isDiskEncrypted: true,
    });
    const reasons = (await fichaMoves(asset.id)).map((m) => m.operation.reason);
    expect(reasons.sort()).toEqual([
      "Sincronización con Entra",
      "Sincronización con Intune",
    ]);
  });

  it("avisa a TI si el usuario principal de Intune no es el custodio", async () => {
    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const holder = await createUserWithRoles(db, "Custodio", []);
    const asset = await laptop({ custodianId: holder.id });
    const intune = device({
      serial: asset.serial,
      primaryUser: "otra@dima.test",
    });
    await syncDevices(db, directory([intune]), clock);
    const inbox = await db.inboxItem.findMany({
      where: { userId: ti.id, eventType: "ACTIVO_CUSTODIO_DISTINTO" },
    });
    expect(inbox).toHaveLength(1);
    expect(inbox[0].link).toBe(`/activos/${asset.id}`);
  });

  it("no arranca si hay otra pasada en curso, salvo que esa haya muerto hace más de 30 min", async () => {
    const running = await db.deviceSync.create({
      data: { startedAt: new Date(NOW.getTime() - 5 * 60_000) },
    });
    await expect(syncDevices(db, directory([]), clock)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await db.deviceSync.update({
      where: { id: running.id },
      data: { startedAt: new Date(NOW.getTime() - 31 * 60_000) },
    });
    await expect(syncDevices(db, directory([]), clock)).resolves.toMatchObject({
      linked: 0,
    });
    await db.deviceSync.update({
      where: { id: running.id },
      data: { finishedAt: NOW },
    });
  });
});
