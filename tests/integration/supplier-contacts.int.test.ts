// tests/integration/supplier-contacts.int.test.ts
// Contactos de proveedores en la misma tabla de puestos que los de clientes (decisión 2026-11-30): la base exige una
// sola empresa y sucursal solo de cliente, el directorio y el alcance los tratan igual, y una persona se transfiere
// de un cliente a un proveedor conservando su ficha.
import { afterAll, describe, expect, it, vi } from "vitest";
import { listContacts } from "@/features/customers/queries/list-contacts";
import type { SessionUser } from "@/server/authz/roles";
import { createContactPosition } from "@/server/customers/create-contact-position";
import { transferContactPosition } from "@/server/customers/transfer-contact-position";
import { createTestPrisma } from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const member = (
  code: SessionUser["roles"][number]["code"],
  areaId: string | null,
): SessionUser => ({
  id: "x",
  name: "X",
  email: "x@dima.test",
  image: null,
  roles: [{ code, areaId }],
});

async function setup() {
  const s = String(Math.floor(Math.random() * 900_000) + 100_000);
  const [customer, supplier, area] = await Promise.all([
    db.customer.create({ data: { name: `Cliente prov ${s}` } }),
    db.supplier.create({ data: { name: `Mayorista ${s}` } }),
    db.area.create({ data: { code: `SP${s}`, name: `Área ${s}` } }),
  ]);
  return { s, customer, supplier, area };
}

describe("contactos de proveedores", () => {
  it("el directorio los muestra con su proveedor y respeta el alcance por área", async () => {
    const { s, supplier, area } = await setup();
    const contact = await db.$transaction((tx) =>
      createContactPosition(tx, {
        supplierId: supplier.id,
        name: `Ejecutiva Ingram ${s}`,
        areaIds: [area.id],
      }),
    );
    const filters = {
      query: `Ejecutiva Ingram ${s}`,
      customerId: null,
      supplierId: null,
      areaId: null,
      userId: null,
      onlyActive: true,
    };
    const [mine] = await listContacts(member("INGENIERO", area.id), filters);
    expect(mine).toMatchObject({
      id: contact.id,
      company: { kind: "PROVEEDOR", id: supplier.id, name: supplier.name },
    });
    const byName = await listContacts(member("INGENIERO", area.id), {
      ...filters,
      query: supplier.name,
    });
    expect(byName.map((c) => c.id)).toContain(contact.id);
    const other = await db.area.create({
      data: { code: `SQ${s}`, name: "Otra" },
    });
    expect(await listContacts(member("INGENIERO", other.id), filters)).toEqual(
      [],
    );
  });

  it("la base exige una sola empresa y no acepta sucursal en un proveedor", async () => {
    const { s, customer, supplier } = await setup();
    const person = await db.contactPerson.create({
      data: { name: `Persona ${s}`, normalizedName: `persona ${s}` },
    });
    const base = { personId: person.id, name: person.name };
    await expect(
      db.customerContact.create({
        data: { ...base, customerId: customer.id, supplierId: supplier.id },
      }),
    ).rejects.toThrow(/cliente_contacto_empresa_ck/);
    await expect(db.customerContact.create({ data: base })).rejects.toThrow(
      /cliente_contacto_empresa_ck/,
    );
    const branch = await db.customerBranch.create({
      data: { customerId: customer.id, name: `Sucursal ${s}` },
    });
    await expect(
      db.customerContact.create({
        data: { ...base, supplierId: supplier.id, branchId: branch.id },
      }),
    ).rejects.toThrow(/cliente_contacto_sucursal_ck/);
  });

  it("transfiere a la persona de un cliente a un proveedor con la misma ficha", async () => {
    const { s, customer, supplier } = await setup();
    const from = await db.$transaction((tx) =>
      createContactPosition(tx, {
        customerId: customer.id,
        name: `Se Muda ${s}`,
      }),
    );
    const { closed, opened } = await db.$transaction((tx) =>
      transferContactPosition(tx, {
        fromContactId: from.id,
        to: { supplierId: supplier.id, name: from.name },
        reason: "Se fue al mayorista",
        today: new Date("2026-11-30"),
      }),
    );
    expect(closed).toMatchObject({ isActive: false, customerId: customer.id });
    expect(opened).toMatchObject({
      personId: from.personId,
      supplierId: supplier.id,
      customerId: null,
      isActive: true,
    });
  });
});
