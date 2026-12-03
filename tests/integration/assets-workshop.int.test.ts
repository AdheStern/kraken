// tests/integration/assets-workshop.int.test.ts
// Operación de taller contra la base (AGENTS.md §2.12, caso ACTIVOS-01): el intercambio de RAM deja cada pieza
// en su lugar con un movimiento, lo inválido no deja nada y dos operaciones sobre la misma pieza no ganan ambas.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { submitWorkshopOperation } from "@/server/assets/submit-workshop-operation";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  const lp = await db.assetWarehouse.create({
    data: {
      code: code(),
      name: "Activos LP",
      kind: "GENERAL",
      cityId: city.id,
    },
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
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const ingA = await createUserWithRoles(db, "Ing A", [{ code: "INGENIERO" }]);
  const ingB = await createUserWithRoles(db, "Ing B", [{ code: "INGENIERO" }]);
  const asset = (custodianId: string) =>
    db.asset.create({
      data: {
        tag: `ACT-${code()}`,
        categoryId: laptop.id,
        status: "ASIGNADO",
        custodianId,
      },
    });
  const a = await asset(ingA.id);
  const b = await asset(ingB.id);
  const piece = (
    capacityGb: number,
    place: { assetId?: string; warehouseId?: string },
  ) =>
    db.assetComponent.create({
      data: {
        componentTypeId: ram.id,
        capacityGb,
        status: place.assetId ? "INSTALADO" : "SUELTO",
        ...place,
      },
    });
  const r1 = await piece(8, { assetId: a.id });
  const r2 = await piece(16, { assetId: b.id });
  const r3 = await piece(16, { assetId: b.id });
  const r4 = await piece(8, { warehouseId: lp.id });
  return {
    lp,
    a,
    b,
    r1,
    r2,
    r3,
    r4,
    tiId: ti.id,
    ingA: ingA.id,
    ingB: ingB.id,
  };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;
const at = (kind: "ASSET" | "WAREHOUSE", id: string) => ({ kind, id });
const run = (
  f: Fixture,
  moves: Parameters<typeof submitWorkshopOperation>[2]["moves"],
) =>
  db.$transaction((tx) =>
    submitWorkshopOperation(tx, f.tiId, {
      reason: "A necesita más memoria",
      moves,
    }),
  );

describe("ACTIVOS-01 contra la base", () => {
  it("R2 de B a A y R1 de A al almacén: dos movimientos, piezas en su lugar y aviso a ambos", async () => {
    const f = await fixture();
    const { operationId } = await run(f, [
      {
        componentId: f.r2.id,
        from: at("ASSET", f.b.id),
        to: at("ASSET", f.a.id),
      },
      {
        componentId: f.r1.id,
        from: at("ASSET", f.a.id),
        to: at("WAREHOUSE", f.lp.id),
      },
    ]);
    const moves = await db.assetMovement.findMany({
      where: { operationId },
      orderBy: { createdAt: "asc" },
    });
    expect(moves.map((m) => m.kind).sort()).toEqual(["INSTALACION", "RETIRO"]);
    const where = async (id: string) =>
      db.assetComponent.findUniqueOrThrow({ where: { id } });
    expect(await where(f.r2.id)).toMatchObject({
      assetId: f.a.id,
      status: "INSTALADO",
    });
    expect(await where(f.r1.id)).toMatchObject({
      warehouseId: f.lp.id,
      assetId: null,
      status: "SUELTO",
    });
    const notified = await db.inboxItem.findMany({
      where: { eventType: "ACTIVO_PIEZAS", userId: { in: [f.ingA, f.ingB] } },
    });
    expect(notified).toHaveLength(2);
  });

  it("instalar R4 en B (3 de 2) se rechaza entero y no deja movimientos", async () => {
    const f = await fixture();
    await expect(
      run(f, [
        {
          componentId: f.r4.id,
          from: at("WAREHOUSE", f.lp.id),
          to: at("ASSET", f.b.id),
        },
      ]),
    ).rejects.toThrow(/ranura RAM excedida \(3 de 2\)/);
    expect(
      await db.assetMovement.count({ where: { componentId: f.r4.id } }),
    ).toBe(0);
  });

  it("dos operaciones sobre la misma pieza: una gana y la otra ve que ya no está ahí", async () => {
    const f = await fixture();
    const move = (to: string) => [
      {
        componentId: f.r4.id,
        from: at("WAREHOUSE", f.lp.id),
        to: at("ASSET", to),
      },
    ];
    await db.assetComponent
      .delete({ where: { id: f.r1.id } })
      .catch(() => undefined);
    const results = await Promise.allSettled([
      run(f, move(f.a.id)),
      run(f, move(f.a.id)),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(
      await db.assetMovement.count({ where: { componentId: f.r4.id } }),
    ).toBe(1);
  });
});
