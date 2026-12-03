// tests/integration/assets-search.int.test.ts
// Búsqueda global de activos y piezas (AGENTS.md §2.12, regla 7): la persona encuentra su equipo por etiqueta y
// sus piezas por serial, pero no los equipos de otros ni lo que está en un almacén; TI encuentra todo.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { searchEverything } from "@/features/search/queries/search-everything";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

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
  const ram = await db.componentType.create({
    data: { code: `RAM-${code()}`, name: "RAM", hasCapacity: true },
  });
  const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
  const beto = await createUserWithRoles(db, "Beto", [{ code: "INGENIERO" }]);
  const prefix = `ZQ${code()}`;
  const asset = (tag: string, custodianId: string | null) =>
    db.asset.create({
      data: {
        tag: `${prefix}-${tag}`,
        categoryId: category.id,
        status: custodianId ? "ASIGNADO" : "EN_ALMACEN",
        custodianId,
        warehouseId: custodianId ? null : warehouse.id,
      },
    });
  const own = await asset("A", ana.id);
  await asset("B", beto.id);
  await asset("C", null);
  const piece = await db.assetComponent.create({
    data: {
      componentTypeId: ram.id,
      serial: `${prefix}-RAM`,
      capacityGb: 16,
      status: "INSTALADO",
      assetId: own.id,
    },
  });
  return { ana, prefix, own, piece };
}

describe("searchEverything · activos", () => {
  it("la persona encuentra solo lo suyo; TI encuentra todo", async () => {
    const f = await fixture();
    const groups = await searchEverything(f.ana, f.prefix);
    const assets = groups.find((g) => g.label === "Activos")?.items ?? [];
    expect(assets.map((a) => a.href)).toEqual([`/activos/${f.own.id}`]);
    expect(groups.find((g) => g.label === "Piezas")?.items).toMatchObject([
      { href: `/activos/piezas/${f.piece.id}`, hint: "RAM" },
    ]);

    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const all = await searchEverything(ti, f.prefix);
    expect(all.find((g) => g.label === "Activos")?.items).toHaveLength(3);
  });

  it("una cuenta sin rol no busca activos", async () => {
    const f = await fixture();
    const nobody = await createUserWithRoles(db, "Sin rol", []);
    const groups = await searchEverything(nobody, f.prefix);
    expect(groups.find((g) => g.label === "Activos")).toBeUndefined();
  });
});
