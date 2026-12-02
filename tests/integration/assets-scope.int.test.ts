// tests/integration/assets-scope.int.test.ts
// Alcance de activos contra la base (AGENTS.md §2.9 «Activos», regla 7): cada quien ve los suyos; el gerente
// de área, los de las personas de sus áreas; TI ve todos, también los que están en un almacén.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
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
  const net = await db.area.create({ data: { code: code(), name: "Redes" } });
  const tel = await db.area.create({
    data: { code: code(), name: "Telefonía" },
  });
  const ana = await createUserWithRoles(db, "Ana", [
    { code: "INGENIERO", areaId: net.id },
  ]);
  const beto = await createUserWithRoles(db, "Beto", [
    { code: "INGENIERO", areaId: tel.id },
  ]);
  const assign = (custodianId: string) =>
    db.asset.create({
      data: {
        tag: code(),
        categoryId: category.id,
        status: "ASIGNADO",
        custodianId,
      },
    });
  const anaLaptop = await assign(ana.id);
  const betoLaptop = await assign(beto.id);
  const stored = await db.asset.create({
    data: {
      tag: code(),
      categoryId: category.id,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
    },
  });
  return {
    net,
    ana,
    ids: { ana: anaLaptop.id, beto: betoLaptop.id, stored: stored.id },
  };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

async function visible(f: Fixture, user: SessionUser) {
  const rows = await db.asset.findMany({
    where: {
      AND: [scopeAssetQuery(user), { id: { in: Object.values(f.ids) } }],
    },
    select: { id: true },
  });
  const byId = Object.entries(f.ids);
  return rows.map((r) => byId.find(([, id]) => id === r.id)?.[0]).sort();
}

const session = (id: string, roles: SessionUser["roles"]): SessionUser => ({
  id,
  name: id,
  email: `${id}@dima.test`,
  image: null,
  roles,
});

describe("scopeAssetQuery", () => {
  it("el ingeniero ve solo su laptop", async () => {
    const f = await fixture();
    expect(await visible(f, f.ana)).toEqual(["ana"]);
  });

  it("el gerente de área ve los de las personas de su área", async () => {
    const f = await fixture();
    const manager = session(randomUUID(), [
      { code: "GERENTE_AREA", areaId: f.net.id },
    ]);
    expect(await visible(f, manager)).toEqual(["ana"]);
  });

  it("TI ve todos, también lo que está en el almacén", async () => {
    const f = await fixture();
    const ti = session(randomUUID(), [{ code: "TI_ACTIVOS", areaId: null }]);
    expect(await visible(f, ti)).toEqual(["ana", "beto", "stored"]);
  });
});
