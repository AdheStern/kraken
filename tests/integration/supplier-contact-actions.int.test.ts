// tests/integration/supplier-contact-actions.int.test.ts
// Contactos de proveedores desde las actions (decisión 2026-11-30): quien crea contactos agrega uno a un proveedor (se suman sus áreas),
// la action exige cliente o proveedor y rechaza la sucursal en un proveedor, el directorio filtrado por proveedor solo
// muestra los contactos que el usuario ve y quien gestiona contactos transfiere a una persona de un cliente a un proveedor.
import { afterAll, describe, expect, it, vi } from "vitest";
import { transferCustomerContact } from "@/features/admin/actions/transfer-customer-contact";
import { upsertCustomerContact } from "@/features/admin/actions/upsert-customer-contact";
import { listContacts } from "@/features/customers/queries/list-contacts";
import type { SessionUser } from "@/server/authz/roles";
import { createContactPosition } from "@/server/customers/create-contact-position";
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

async function setup() {
  const s = String(Math.floor(Math.random() * 900_000) + 100_000);
  const [customer, supplier, mine, other] = await Promise.all([
    db.customer.create({ data: { name: `Cliente acc ${s}` } }),
    db.supplier.create({ data: { name: `Mayorista acc ${s}` } }),
    db.area.create({ data: { code: `AM${s}`, name: `Mía ${s}` } }),
    db.area.create({ data: { code: `AO${s}`, name: `Otra ${s}` } }),
  ]);
  return { s, customer, supplier, mine, other };
}

describe("contactos en la ficha del proveedor", () => {
  it("un ingeniero agrega un contacto al proveedor y solo ve los de sus áreas", async () => {
    const { s, supplier, mine, other } = await setup();
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: mine.id },
    ]);
    const created = await upsertCustomerContact({
      id: null,
      supplierId: supplier.id,
      name: `Ejecutivo Cuenta ${s}`,
      position: "KAM",
      emails: [],
      phones: [],
    });
    expect(created.ok).toBe(true);
    await db.$transaction((tx) =>
      createContactPosition(tx, {
        supplierId: supplier.id,
        name: `Soporte Ajeno ${s}`,
        areaIds: [other.id],
      }),
    );
    const visible = await listContacts(sessionUser, {
      query: "",
      customerId: null,
      supplierId: supplier.id,
      areaId: null,
      userId: null,
      onlyActive: true,
    });
    expect(visible.map((c) => c.name)).toEqual([`Ejecutivo Cuenta ${s}`]);
    expect(visible[0].areaIds).toEqual([mine.id]);
  });

  it("exige cliente o proveedor y no acepta sucursal en un proveedor", async () => {
    const { s, customer, supplier } = await setup();
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const branch = await db.customerBranch.create({
      data: { customerId: customer.id, name: `Sucursal ${s}` },
    });
    const base = {
      id: null,
      name: `Nadie ${s}`,
      position: "",
      emails: [],
      phones: [],
    };
    const cases = [
      { ...base },
      { ...base, customerId: customer.id, supplierId: supplier.id },
      { ...base, supplierId: supplier.id, branchId: branch.id },
    ];
    for (const input of cases)
      expect(await upsertCustomerContact(input)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION" },
      });
  });

  it("transfiere a una persona de un cliente al proveedor", async () => {
    const { s, customer, supplier } = await setup();
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const from = await db.$transaction((tx) =>
      createContactPosition(tx, { customerId: customer.id, name: `Muda ${s}` }),
    );
    const result = await transferCustomerContact({
      fromContactId: from.id,
      supplierId: supplier.id,
      name: from.name,
      emails: [],
      phones: [],
      position: "",
      reason: "",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const opened = await db.customerContact.findUniqueOrThrow({
      where: { id: result.data.id },
    });
    expect(opened).toMatchObject({
      personId: from.personId,
      supplierId: supplier.id,
      isActive: true,
    });
    const closed = await db.customerContact.findUniqueOrThrow({
      where: { id: from.id },
    });
    expect(closed.exitReason).toBe(`Pasó a ${supplier.name}`);
  });
});
