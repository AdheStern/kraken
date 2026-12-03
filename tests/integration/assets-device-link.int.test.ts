// tests/integration/assets-device-link.int.test.ts
// Enlace a mano de un dispositivo de Intune o Entra (AGENTS.md §2.12): guarda el id en el activo, la ficha pasa a
// esa fuente y el dispositivo sale de la lista; un id que ya tiene otro activo es CONFLICT; solo TI enlaza.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { linkUnlinkedDevice as linkAction } from "@/features/assets/actions/link-unlinked-device";
import { linkUnlinkedDevice } from "@/server/assets/link-unlinked-device";
import type { SessionUser } from "@/server/authz/roles";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

let sessionUser: SessionUser | null = null;
vi.mock("@/server/session", () => ({
  getSessionUser: async () => sessionUser,
}));

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Laptop ${code()}`, hasItProfile: true },
  });
  const asset = () =>
    db.asset.create({
      data: {
        tag: `ACT-${code()}`,
        categoryId: category.id,
        status: "EN_ALMACEN",
        warehouseId: warehouse.id,
      },
    });
  const device = await db.unlinkedDevice.create({
    data: {
      source: "INTUNE",
      externalId: randomUUID(),
      deviceName: `LP-${code()}`,
      reason: "SIN_COINCIDENCIA",
    },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { first: await asset(), second: await asset(), device, ti };
}

describe("linkUnlinkedDevice", () => {
  it("guarda el id, pasa la ficha a Intune y saca el dispositivo de la lista", async () => {
    const f = await fixture();
    const result = await db.$transaction((tx) =>
      linkUnlinkedDevice(tx, f.ti.id, {
        unlinkedId: f.device.id,
        assetId: f.first.id,
      }),
    );
    expect(result.tag).toBe(f.first.tag);
    const saved = await db.asset.findUniqueOrThrow({
      where: { id: f.first.id },
    });
    expect(saved).toMatchObject({
      intuneDeviceId: f.device.externalId,
      profileSource: "INTUNE",
    });
    expect(await db.unlinkedDevice.count({ where: { id: f.device.id } })).toBe(
      0,
    );
    expect(
      await db.auditEvent.count({
        where: { entityId: f.first.id, action: "ENLACE_DISPOSITIVO" },
      }),
    ).toBe(1);
  });

  it("rechaza con CONFLICT un id que ya tiene otro activo", async () => {
    const f = await fixture();
    await db.asset.update({
      where: { id: f.second.id },
      data: { intuneDeviceId: f.device.externalId, profileSource: "INTUNE" },
    });
    await expect(
      db.$transaction((tx) =>
        linkUnlinkedDevice(tx, f.ti.id, {
          unlinkedId: f.device.id,
          assetId: f.first.id,
        }),
      ),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: `Ese equipo de Intune ya está enlazado a ${f.second.tag}.`,
    });
    expect(await db.unlinkedDevice.count({ where: { id: f.device.id } })).toBe(
      1,
    );
  });

  it("solo TI enlaza", async () => {
    const f = await fixture();
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO" },
    ]);
    const result = await linkAction({
      unlinkedId: f.device.id,
      assetId: f.first.id,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    const saved = await db.asset.findUniqueOrThrow({
      where: { id: f.first.id },
    });
    expect(saved.intuneDeviceId).toBeNull();
  });
});
