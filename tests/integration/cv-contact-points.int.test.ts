// tests/integration/cv-contact-points.int.test.ts
// Al elegir un contacto en la cabecera del CV (decisión 2026-12-01): las opciones traen todos sus correos y
// teléfonos con la principal primero, y prellenan la principal.
import { afterAll, describe, expect, it, vi } from "vitest";
import { getCvContactOptions } from "@/features/sales-control/queries/get-cv-contact-options";
import { createContactPosition } from "@/server/customers/create-contact-position";
import { createTestPrisma } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const point = (value: string, isPrimary = false) => ({
  value,
  type: null,
  label: null,
  isPrimary,
});

describe("opciones de contacto del CV", () => {
  it("traen todas las listas con la principal primero", async () => {
    const s = String(Math.floor(Math.random() * 900_000) + 100_000);
    const customer = await db.customer.create({
      data: { name: `CV listas ${s}` },
    });
    await db.$transaction((tx) =>
      createContactPosition(tx, {
        customerId: customer.id,
        name: `Eva ${s}`,
        email: "eva.facturas@x.bo",
        emails: [point("eva@x.bo"), point("eva.facturas@x.bo", true)],
        phone: "+591 7000 0001",
        phones: [point("+591 7000 0001", true)],
      }),
    );
    const [option] = await getCvContactOptions(customer.id);
    expect(option).toMatchObject({
      email: "eva.facturas@x.bo",
      emails: ["eva.facturas@x.bo", "eva@x.bo"],
      phone: "+591 7000 0001",
      phones: ["+591 7000 0001"],
    });
  });
});
