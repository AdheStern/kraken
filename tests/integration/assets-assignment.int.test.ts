// tests/integration/assets-assignment.int.test.ts
// Entregar, confirmar y devolver un equipo (AGENTS.md §2.12, regla 6): cada cambio de lugar con su movimiento
// en la misma transacción, aviso a quien lo recibe y estados que no se saltan.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { assignAsset } from "@/server/assets/assign-asset";
import { confirmAssetReceipt } from "@/server/assets/confirm-asset-receipt";
import { returnAsset } from "@/server/assets/return-asset";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Laptop ${code()}` },
  });
  const asset = await db.asset.create({
    data: {
      tag: `ACT-${code()}`,
      categoryId: category.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
    },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
  return { warehouse, asset, tiId: ti.id, anaId: ana.id };
}

describe("asignación de activos", () => {
  it("entrega, confirma y devuelve dejando cada paso en el libro", async () => {
    const f = await fixture();
    await db.$transaction((tx) =>
      assignAsset(tx, f.tiId, {
        assetId: f.asset.id,
        custodianId: f.anaId,
        reason: "Ingreso",
      }),
    );
    let saved = await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } });
    expect(saved).toMatchObject({
      status: "ASIGNADO",
      custodianId: f.anaId,
      warehouseId: null,
    });
    expect(
      await db.inboxItem.count({
        where: { userId: f.anaId, eventType: "ACTIVO_ASIGNADO" },
      }),
    ).toBe(1);

    const now = new Date("2026-12-03T14:00:00Z");
    await db.$transaction((tx) =>
      confirmAssetReceipt(tx, f.anaId, f.asset.id, now),
    );
    saved = await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } });
    expect(saved.receiptConfirmedAt).toEqual(now);

    await db.$transaction((tx) =>
      returnAsset(tx, f.tiId, {
        assetId: f.asset.id,
        warehouseId: f.warehouse.id,
        reason: "Cambio de equipo",
      }),
    );
    saved = await db.asset.findUniqueOrThrow({ where: { id: f.asset.id } });
    expect(saved).toMatchObject({
      status: "EN_ALMACEN",
      custodianId: null,
      receiptConfirmedAt: null,
    });
    const moves = await db.assetMovement.findMany({
      where: { assetId: f.asset.id },
      orderBy: { createdAt: "asc" },
    });
    expect(moves.map((m) => m.kind)).toEqual(["ASIGNACION", "DEVOLUCION"]);
  });

  it("no entrega lo ya asignado ni confirma lo ajeno o devuelve lo que está en almacén", async () => {
    const f = await fixture();
    await expect(
      db.$transaction((tx) =>
        confirmAssetReceipt(tx, f.anaId, f.asset.id, new Date()),
      ),
    ).rejects.toThrow(/no está a tu nombre/);
    await expect(
      db.$transaction((tx) =>
        returnAsset(tx, f.tiId, {
          assetId: f.asset.id,
          warehouseId: f.warehouse.id,
          reason: "x x x",
        }),
      ),
    ).rejects.toThrow(/no está asignado/);
    await db.$transaction((tx) =>
      assignAsset(tx, f.tiId, {
        assetId: f.asset.id,
        custodianId: f.anaId,
        reason: null,
      }),
    );
    await expect(
      db.$transaction((tx) =>
        assignAsset(tx, f.tiId, {
          assetId: f.asset.id,
          custodianId: f.tiId,
          reason: null,
        }),
      ),
    ).rejects.toThrow(/almacén general/);
  });
});
