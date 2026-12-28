// tests/integration/assets-intake.int.test.ts
// Ingreso de varios activos (AGENTS.md §2.12, decisión 2026-12-28): una etiqueta y un ALTA por serial, y todo o nada.
import { randomUUID } from "node:crypto";
import { afterAll, expect, it } from "vitest";
import { registerAssetIntake } from "@/server/assets/register-asset-intake";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const category = await db.assetCategory.create({
    data: { name: `Audífonos ${code()}` },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const intake = (serials: string[]) =>
    db.$transaction((tx) =>
      registerAssetIntake(tx, ti.id, {
        cityId: city.id,
        lots: [
          {
            categoryId: category.id,
            brandId: null,
            model: "Evolve2 40",
            capacityGb: null,
            purchasedOn: "2026-12-28",
            warrantyUntil: null,
            serials,
          },
        ],
      }),
    );
  return { category, intake };
}

it("registra 50 equipos con su etiqueta y su movimiento de alta", async () => {
  const { category, intake } = await fixture();
  const serials = Array.from({ length: 50 }, () => code());
  const created = await intake(serials);
  expect(created.map((c) => c.serial)).toEqual(serials);
  expect(new Set(created.map((c) => c.tag)).size).toBe(50);
  const assets = await db.asset.findMany({
    where: { categoryId: category.id },
  });
  expect(assets).toHaveLength(50);
  expect(
    assets.every((a) => a.status === "EN_ALMACEN" && a.model === "Evolve2 40"),
  ).toBe(true);
  const movements = await db.assetMovement.findMany({
    where: { assetId: { in: assets.map((a) => a.id) } },
  });
  expect(movements.map((m) => m.kind)).toEqual(Array(50).fill("ALTA"));
});

it("si un serial ya está registrado no entra ninguno", async () => {
  const { category, intake } = await fixture();
  const serial = code();
  await intake([serial]);
  await expect(intake([code(), serial])).rejects.toThrow("ya está registrado");
  expect(await db.asset.count({ where: { categoryId: category.id } })).toBe(1);
});
