// tests/integration/assets-constraints.int.test.ts
// Restricciones del esquema activos (AGENTS.md §2.12): un solo lugar por activo, pieza y existencia, un almacén
// general por ciudad, movimientos que mueven una sola cosa y libro inmutable.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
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
    data: { name: `Laptop ${code()}`, hasItProfile: true },
  });
  const ram = await db.componentType.create({
    data: { code: code(), name: "RAM", hasCapacity: true },
  });
  const user = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { city, warehouse, category, ram, userId: user.id };
}

describe("activos: lugar único", () => {
  it("un activo está en un almacén o con una persona, y ASIGNADO exige custodio", async () => {
    const { warehouse, category, userId } = await fixture();
    const base = { categoryId: category.id };
    await expect(
      db.asset.create({ data: { ...base, tag: code(), status: "EN_ALMACEN" } }),
    ).rejects.toThrow(/activo_lugar_ck/);
    await expect(
      db.asset.create({
        data: {
          ...base,
          tag: code(),
          status: "EN_ALMACEN",
          warehouseId: warehouse.id,
          custodianId: userId,
        },
      }),
    ).rejects.toThrow(/activo_lugar_ck/);
    await expect(
      db.asset.create({
        data: {
          ...base,
          tag: code(),
          status: "ASIGNADO",
          warehouseId: warehouse.id,
        },
      }),
    ).rejects.toThrow(/activo_asignado_ck/);
    await db.asset.create({
      data: { ...base, tag: code(), status: "ASIGNADO", custodianId: userId },
    });
  });

  it("una pieza está instalada en un activo o suelta en un almacén", async () => {
    const { warehouse, category, ram } = await fixture();
    const asset = await db.asset.create({
      data: {
        tag: code(),
        categoryId: category.id,
        status: "EN_ALMACEN",
        warehouseId: warehouse.id,
      },
    });
    const piece = { componentTypeId: ram.id, capacityGb: 16 };
    await expect(
      db.assetComponent.create({
        data: { ...piece, status: "SUELTO", assetId: asset.id },
      }),
    ).rejects.toThrow(/componente_instalado_ck/);
    await expect(
      db.assetComponent.create({ data: { ...piece, status: "SUELTO" } }),
    ).rejects.toThrow(/componente_lugar_ck/);
    await db.assetComponent.create({
      data: { ...piece, status: "INSTALADO", assetId: asset.id },
    });
  });

  it("admite un solo almacén general activo por ciudad", async () => {
    const { city } = await fixture();
    await expect(
      db.assetWarehouse.create({
        data: { code: code(), name: "Otro", kind: "GENERAL", cityId: city.id },
      }),
    ).rejects.toThrow();
  });
});

describe("activos: libro", () => {
  it("un movimiento mueve una sola cosa y es inmutable", async () => {
    const { warehouse, category, userId } = await fixture();
    const asset = await db.asset.create({
      data: {
        tag: code(),
        categoryId: category.id,
        status: "EN_ALMACEN",
        warehouseId: warehouse.id,
      },
    });
    const operation = await db.assetOperation.create({
      data: { kind: "ALTA", actorId: userId },
    });
    await expect(
      db.assetMovement.create({
        data: {
          operationId: operation.id,
          kind: "ALTA",
          assetId: asset.id,
          categoryId: category.id,
          quantity: 1,
        },
      }),
    ).rejects.toThrow(/movimiento_objeto_ck/);
    const move = await db.assetMovement.create({
      data: {
        operationId: operation.id,
        kind: "ALTA",
        assetId: asset.id,
        toWarehouseId: warehouse.id,
      },
    });
    await expect(
      db.assetMovement.update({
        where: { id: move.id },
        data: { toWarehouseId: null },
      }),
    ).rejects.toThrow(/inmutable/);
    await expect(
      db.assetOperation.delete({ where: { id: operation.id } }),
    ).rejects.toThrow(/inmutable/);
  });

  it("la existencia por cantidad nunca es negativa", async () => {
    const { warehouse } = await fixture();
    const cable = await db.assetCategory.create({
      data: { name: `Cable ${code()}`, tracking: "CANTIDAD" },
    });
    await expect(
      db.assetHolding.create({
        data: { categoryId: cable.id, warehouseId: warehouse.id, quantity: -1 },
      }),
    ).rejects.toThrow(/existencia_cantidad_ck/);
  });
});
