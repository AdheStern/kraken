// tests/integration/assets-condition-trajectory.int.test.ts
// Un cambio de condición no mueve la pieza (AGENTS.md §2.12): su recorrido sigue abierto y el cambio se lista
// aparte, con el antes, el después y el motivo.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { getComponentTrajectory } from "@/features/assets/queries/get-component-trajectory";
import { changeAssetCondition } from "@/server/assets/change-asset-condition";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const code = () => randomUUID().slice(0, 8).toUpperCase();

describe("recorrido de una pieza con cambios de condición", () => {
  it("el tramo sigue abierto y el cambio va en su lista", async () => {
    const city = await createCity(db);
    const warehouse = await db.assetWarehouse.create({
      data: { code: code(), name: "Activos", kind: "GENERAL", cityId: city.id },
    });
    const type = await db.componentType.create({
      data: { code: `DISCO-${code()}`, name: "Disco", hasCapacity: true },
    });
    const piece = await db.assetComponent.create({
      data: {
        componentTypeId: type.id,
        status: "SUELTO",
        warehouseId: warehouse.id,
      },
    });
    const ti = await createUserWithRoles(db, "TI", [{ code: "TI_ACTIVOS" }]);
    const alta = await db.assetOperation.create({
      data: { kind: "ALTA", actorId: ti.id },
    });
    await db.assetMovement.create({
      data: {
        operationId: alta.id,
        kind: "ALTA",
        componentId: piece.id,
        toWarehouseId: warehouse.id,
      },
    });
    await db.$transaction((tx) =>
      changeAssetCondition(tx, ti.id, {
        target: { componentId: piece.id },
        condition: "DANO_MODERADO",
        reason: "Sectores dañados",
      }),
    );
    const trajectory = await getComponentTrajectory(ti, piece.id);
    expect(trajectory?.segments).toMatchObject([
      { placeId: warehouse.id, until: null },
    ]);
    expect(trajectory).toMatchObject({
      condition: "DANO_MODERADO",
      conditionChanges: [
        { before: "BUENO", after: "DANO_MODERADO", reason: "Sectores dañados" },
      ],
    });
  });
});
