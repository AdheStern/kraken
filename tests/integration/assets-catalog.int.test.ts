// tests/integration/assets-catalog.int.test.ts
// Catálogos de activos (AGENTS.md §2.12): una ranura no baja de lo instalado, un tipo con equipos no cambia entre
// etiqueta y cantidad, y un almacén con cosas no se da de baja.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { upsertAssetCategory } from "@/server/assets/catalog/asset-categories";
import { setAssetWarehouseActive } from "@/server/assets/catalog/asset-warehouses";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const ram = await db.componentType.create({
    data: { code: `RAM${code()}`, name: "RAM", hasCapacity: true },
  });
  const laptop = await db.assetCategory.create({
    data: {
      name: `Laptop ${code()}`,
      slots: { create: [{ componentTypeId: ram.id, maxCount: 2 }] },
    },
  });
  const asset = await db.asset.create({
    data: {
      tag: `DIMA-${code()}`,
      categoryId: laptop.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
    },
  });
  for (const capacityGb of [8, 8])
    await db.assetComponent.create({
      data: {
        componentTypeId: ram.id,
        capacityGb,
        status: "INSTALADO",
        assetId: asset.id,
      },
    });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  return { warehouse, ram, laptop, tiId: ti.id };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

const save = (
  f: Fixture,
  over: Partial<Parameters<typeof upsertAssetCategory>[2]>,
) =>
  db.$transaction((tx) =>
    upsertAssetCategory(tx, f.tiId, {
      id: f.laptop.id,
      name: f.laptop.name,
      tracking: "UNIDAD",
      hasItProfile: true,
      hasCapacity: false,
      isActive: true,
      slots: [{ componentTypeId: f.ram.id, maxCount: 2 }],
      ...over,
    }),
  );

describe("catálogos de activos", () => {
  it("no deja bajar una ranura por debajo de lo instalado, sí subirla", async () => {
    const f = await fixture();
    await expect(
      save(f, { slots: [{ componentTypeId: f.ram.id, maxCount: 1 }] }),
    ).rejects.toThrow(/más piezas de las que dejarías/);
    await save(f, { slots: [{ componentTypeId: f.ram.id, maxCount: 4 }] });
    const slot = await db.assetCategorySlot.findFirstOrThrow({
      where: { categoryId: f.laptop.id },
    });
    expect(slot.maxCount).toBe(4);
  });

  it("un tipo con equipos no pasa a llevarse por cantidad", async () => {
    const f = await fixture();
    await expect(save(f, { tracking: "CANTIDAD" })).rejects.toThrow(
      /no cambia entre etiqueta y cantidad/,
    );
  });

  it("un almacén con equipos no se da de baja", async () => {
    const f = await fixture();
    await expect(
      db.$transaction((tx) =>
        setAssetWarehouseActive(tx, f.tiId, f.warehouse.id, false),
      ),
    ).rejects.toThrow(/todavía guarda 1 equipos/);
  });
});
