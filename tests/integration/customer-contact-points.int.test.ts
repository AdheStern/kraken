// tests/integration/customer-contact-points.int.test.ts
// Correos y teléfonos en listas desde la ficha del cliente y de la sucursal (decisión 2026-12-01): la action guarda la
// lista y deja en la columna de un solo valor la principal (la que sigue leyendo el resto de Kraken).
import { afterAll, describe, expect, it, vi } from "vitest";
import { upsertCustomer } from "@/features/admin/actions/upsert-customer";
import { upsertCustomerBranch } from "@/features/admin/actions/upsert-customer-branch";
import { getCustomer } from "@/features/admin/queries/get-customer";
import type { SessionUser } from "@/server/authz/roles";
import { createTestPrisma, createUserWithRoles } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  const prisma = create();
  return {
    prisma,
    runInTransaction: (work: never) => prisma.$transaction(work),
  };
});

let sessionUser: SessionUser | null = null;
vi.mock("@/server/session", () => ({
  getSessionUser: async () => sessionUser,
}));

const db = createTestPrisma();
afterAll(() => db.$disconnect());

describe("listas de correos y teléfonos del cliente", () => {
  it("guarda varias, deja la principal en la columna de un valor y las relee", async () => {
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const s = String(Math.floor(Math.random() * 900_000) + 100_000);
    const saved = await upsertCustomer({
      id: null,
      name: `Listas ${s}`,
      taxId: "",
      address: "",
      country: "Bolivia",
      industryId: null,
      companyType: null,
      municipalityId: null,
      emails: [
        { value: "Ventas@Cliente.bo", type: "OFICINA" },
        { value: "facturas@cliente.bo", type: "FACTURACION", isPrimary: true },
      ],
      phones: [{ value: "+591 2 244 0011" }, { value: "" }],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const row = await db.customer.findUniqueOrThrow({
      where: { id: saved.data.id },
    });
    expect(row.phones).toEqual([
      { value: "+591 2 244 0011", type: null, label: null, isPrimary: true },
    ]);
    const detail = await getCustomer(sessionUser, saved.data.id);
    expect(detail?.emails.map((e) => [e.value, e.isPrimary])).toEqual([
      ["ventas@cliente.bo", false],
      ["facturas@cliente.bo", true],
    ]);

    const branch = await upsertCustomerBranch({
      id: null,
      customerId: saved.data.id,
      name: "Oficina Santa Cruz",
      address: "",
      municipalityId: null,
      latitude: "",
      longitude: "",
      phones: [
        { value: "+591 3 333 4444", type: "OFICINA" },
        { value: "+591 7000 0001", type: "WHATSAPP" },
      ],
    });
    expect(branch.ok).toBe(true);
    const again = await getCustomer(sessionUser, saved.data.id);
    expect(again?.branches[0].phones.map((p) => p.value)).toEqual([
      "+591 3 333 4444",
      "+591 7000 0001",
    ]);
    const stored = await db.customerBranch.findFirstOrThrow({
      where: { customerId: saved.data.id },
    });
    expect((stored.phones as { value: string }[])[0].value).toBe(
      "+591 3 333 4444",
    );
  });
});
