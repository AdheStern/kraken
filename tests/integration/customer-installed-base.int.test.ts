// tests/integration/customer-installed-base.int.test.ts
// Base instalada del cliente (decisión 2026-12-09): solo la versión aprobada vigente, líneas con serial o vigencia,
// sin saldo inicial ni anulados, y con el alcance de quien ve el CV (regla 7).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { listCustomerInstalledBase } from "@/features/sales-control/queries/list-customer-installed-base";
import type { SessionUser } from "@/server/authz/roles";
import {
  createCvFixture,
  createTestPrisma,
  createUserWithRoles,
  createVersion,
} from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());
const clock = { now: () => new Date("2026-12-09T15:00:00Z") };

let f: Awaited<ReturnType<typeof createCvFixture>>;
let manager: SessionUser;
let otherSeller: SessionUser;
let engineer: SessionUser;

function line(versionId: string, position: number, data: object) {
  return db.cvLine.create({
    data: {
      versionId,
      position,
      kind: "ITEM",
      areaId: f.area.id,
      quantity: "1",
      unitCostUsd: "100",
      unitSaleUsd: "200",
      factor: "2",
      pricingSource: "FACTOR",
      description: `Línea ${position}`,
      ...data,
    },
  });
}

beforeAll(async () => {
  f = await createCvFixture(db);
  await line(f.version.id, 1, { coverageEnd: new Date("2027-01-01") });
  await db.cvVersion.update({
    where: { id: f.version.id },
    data: { status: "REEMPLAZADA", approvedAt: new Date("2026-01-01") },
  });
  const v2 = await createVersion(db, f.cv.id, f.userId, 2);
  await line(v2.id, 1, {
    description: "Switch",
    serials: { create: [{ serial: "SN-2" }, { serial: "SN-1" }] },
  });
  await line(v2.id, 2, {
    description: "Soporte",
    coverageStart: new Date("2026-01-01"),
    coverageEnd: new Date("2026-12-31"),
  });
  await line(v2.id, 3, { description: "Instalación" });
  await db.cvVersion.update({
    where: { id: v2.id },
    data: { status: "APROBADA", approvedAt: new Date("2026-02-01") },
  });
  manager = await createUserWithRoles(db, "Gerente", [
    { code: "GERENTE_AREA", areaId: f.area.id },
  ]);
  otherSeller = await createUserWithRoles(db, "Otro comercial", [
    { code: "COMERCIAL" },
  ]);
  engineer = await createUserWithRoles(db, "Ingeniero", [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
});

describe("listCustomerInstalledBase", () => {
  it("lista solo la versión vigente con seriales o vigencia y su estado", async () => {
    const items = await listCustomerInstalledBase(
      manager,
      f.customer.id,
      clock,
    );
    expect(items.map((i) => i.description)).toEqual(["Soporte", "Switch"]);
    expect(items[0]).toMatchObject({
      status: "POR_VENCER",
      daysLeft: 22,
      coverageEnd: "2026-12-31",
      cvLabel: `${f.cv.code} v2`,
    });
    expect(items[1]).toMatchObject({
      status: "SIN_VIGENCIA",
      serials: ["SN-1", "SN-2"],
    });
    expect(items[0]).not.toHaveProperty("unitSaleUsd");
  });

  it("no muestra los CV que el usuario no ve", async () => {
    await expect(
      listCustomerInstalledBase(otherSeller, f.customer.id, clock),
    ).resolves.toEqual([]);
    await expect(
      listCustomerInstalledBase(engineer, f.customer.id, clock),
    ).resolves.toEqual([]);
  });

  it("excluye los CV anulados y los de saldo inicial", async () => {
    await db.cv.update({
      where: { id: f.cv.id },
      data: { isOpeningBalance: true },
    });
    await expect(
      listCustomerInstalledBase(manager, f.customer.id, clock),
    ).resolves.toEqual([]);
    await db.cv.update({
      where: { id: f.cv.id },
      data: { isOpeningBalance: false, voidedAt: new Date() },
    });
    await expect(
      listCustomerInstalledBase(manager, f.customer.id, clock),
    ).resolves.toEqual([]);
  });
});
