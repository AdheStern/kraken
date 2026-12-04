// tests/integration/assets-condition.int.test.ts
// Condición física de activos y piezas (AGENTS.md §2.12, decisión 2026-12-04): cada cambio con su
// CAMBIO_CONDICION en la misma transacción, un inoperativo no se entrega y lo dado de baja no cambia.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { assignAsset } from "@/server/assets/assign-asset";
import { changeAssetCondition } from "@/server/assets/change-asset-condition";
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
      tag: `DIMA-${code()}`,
      categoryId: category.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
    },
  });
  const ram = await db.componentType.create({
    data: { code: `RAM-${code()}`, name: "Memoria RAM", hasCapacity: true },
  });
  const piece = await db.assetComponent.create({
    data: {
      componentTypeId: ram.id,
      serial: `R-${code()}`,
      status: "SUELTO",
      warehouseId: warehouse.id,
    },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
  return { asset, piece, tiId: ti.id, anaId: ana.id };
}

describe("condición de activos y piezas", () => {
  it("nace en BUENO y cada cambio deja su movimiento con el antes y el después", async () => {
    const f = await fixture();
    expect(f.asset.condition).toBe("BUENO");
    await db.$transaction((tx) =>
      changeAssetCondition(tx, f.tiId, {
        target: { assetId: f.asset.id },
        condition: "DANO_LEVE",
        reason: "Bisagra floja",
      }),
    );
    await db.$transaction((tx) =>
      changeAssetCondition(tx, f.tiId, {
        target: { componentId: f.piece.id },
        condition: "DANO_GRAVE",
        reason: "Falla en pruebas",
      }),
    );
    const moves = await db.assetMovement.findMany({
      where: { OR: [{ assetId: f.asset.id }, { componentId: f.piece.id }] },
      include: { operation: true },
      orderBy: { createdAt: "asc" },
    });
    expect(moves).toMatchObject([
      {
        kind: "CAMBIO_CONDICION",
        conditionBefore: "BUENO",
        conditionAfter: "DANO_LEVE",
        operation: { kind: "CONDICION", reason: "Bisagra floja" },
      },
      { kind: "CAMBIO_CONDICION", conditionAfter: "DANO_GRAVE" },
    ]);
    const piece = await db.assetComponent.findUniqueOrThrow({
      where: { id: f.piece.id },
    });
    expect(piece.condition).toBe("DANO_GRAVE");
  });

  it("no repite la misma condición", async () => {
    const f = await fixture();
    await expect(
      db.$transaction((tx) =>
        changeAssetCondition(tx, f.tiId, {
          target: { assetId: f.asset.id },
          condition: "BUENO",
          reason: "Revisión",
        }),
      ),
    ).rejects.toMatchObject({ code: "VALIDATION" });
  });

  it("un inoperativo no se entrega; uno con daño grave sí", async () => {
    const f = await fixture();
    const set = (condition: "INOPERATIVO" | "DANO_GRAVE") =>
      db.$transaction((tx) =>
        changeAssetCondition(tx, f.tiId, {
          target: { assetId: f.asset.id },
          condition,
          reason: "Revisión",
        }),
      );
    const assign = () =>
      db.$transaction((tx) =>
        assignAsset(tx, f.tiId, {
          assetId: f.asset.id,
          custodianId: f.anaId,
          reason: null,
        }),
      );
    await set("INOPERATIVO");
    await expect(assign()).rejects.toMatchObject({ code: "INVALID_STATE" });
    await set("DANO_GRAVE");
    await expect(assign()).resolves.toMatchObject({
      operationId: expect.any(String),
    });
  });

  it("lo dado de baja ya no cambia de condición", async () => {
    const f = await fixture();
    await db.asset.update({
      where: { id: f.asset.id },
      data: { status: "BAJA" },
    });
    await expect(
      db.$transaction((tx) =>
        changeAssetCondition(tx, f.tiId, {
          target: { assetId: f.asset.id },
          condition: "INOPERATIVO",
          reason: "Revisión",
        }),
      ),
    ).rejects.toMatchObject({ code: "INVALID_STATE" });
  });
});
