// tests/integration/assets-accessories.int.test.ts
// Accesorios por cantidad (AGENTS.md §2.12, regla 6): ingreso, entrega y devolución mueven la existencia junto
// con su movimiento, nunca por debajo de cero, y la suma del libro da la existencia.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  type AccessoryMoveData,
  registerAccessoryMove,
} from "@/server/assets/register-accessory-move";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

async function fixture() {
  const city = await createCity(db);
  const warehouse = await db.assetWarehouse.create({
    data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
  });
  const cable = await db.assetCategory.create({
    data: { name: `Cable HDMI ${code()}`, tracking: "CANTIDAD" },
  });
  const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
  const ana = await createUserWithRoles(db, "Ana", [{ code: "INGENIERO" }]);
  return { warehouse, cable, tiId: ti.id, anaId: ana.id };
}

type Fixture = Awaited<ReturnType<typeof fixture>>;

const move = (f: Fixture, over: Partial<AccessoryMoveData>) =>
  db.$transaction((tx) =>
    registerAccessoryMove(tx, f.tiId, {
      kind: "ALTA",
      categoryId: f.cable.id,
      quantity: 10,
      warehouseId: f.warehouse.id,
      personId: null,
      reason: null,
      ...over,
    }),
  );

const held = async (f: Fixture) => {
  const rows = await db.assetHolding.findMany({
    where: { categoryId: f.cable.id },
  });
  return {
    warehouse: rows.find((r) => r.warehouseId)?.quantity ?? 0,
    ana: rows.find((r) => r.custodianId === f.anaId)?.quantity ?? 0,
  };
};

describe("accesorios por cantidad", () => {
  it("ingresa, entrega y devuelve con su movimiento", async () => {
    const f = await fixture();
    await move(f, {});
    await move(f, { kind: "ASIGNACION", quantity: 3, personId: f.anaId });
    await move(f, { kind: "DEVOLUCION", quantity: 1, personId: f.anaId });
    expect(await held(f)).toEqual({ warehouse: 8, ana: 2 });
    const moves = await db.assetMovement.findMany({
      where: { categoryId: f.cable.id },
    });
    expect(moves.map((m) => [m.kind, m.quantity])).toEqual([
      ["ALTA", 10],
      ["ASIGNACION", 3],
      ["DEVOLUCION", 1],
    ]);
  });

  it("no entrega más de lo que hay ni deja rastro del intento", async () => {
    const f = await fixture();
    await move(f, { quantity: 2 });
    await expect(
      move(f, { kind: "ASIGNACION", quantity: 5, personId: f.anaId }),
    ).rejects.toThrow(/Solo hay 2/);
    expect(await held(f)).toEqual({ warehouse: 2, ana: 0 });
    expect(
      await db.assetMovement.count({ where: { categoryId: f.cable.id } }),
    ).toBe(1);
  });

  it("una categoría con etiqueta no se mueve por cantidad", async () => {
    const f = await fixture();
    const laptop = await db.assetCategory.create({
      data: { name: `Laptop ${code()}` },
    });
    await expect(move(f, { categoryId: laptop.id })).rejects.toThrow(
      /por cantidad/,
    );
  });
});
