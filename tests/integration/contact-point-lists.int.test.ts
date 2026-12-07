// tests/integration/contact-point-lists.int.test.ts
// Listas de correos y teléfonos (decisión 2026-12-01): la base solo acepta una lista JSON.
import { afterAll, describe, expect, it } from "vitest";
import { createTestPrisma } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const stamp = () => String(Math.floor(Math.random() * 900_000) + 100_000);

describe("listas de correos y teléfonos", () => {
  it("la base rechaza una lista que no es un arreglo", async () => {
    const customer = await db.customer.create({
      data: { name: `Lista ${stamp()}` },
    });
    await expect(
      db.customer.update({
        where: { id: customer.id },
        data: { emails: { value: "x" } },
      }),
    ).rejects.toThrow(/cliente_correos_ck/);
  });
});
