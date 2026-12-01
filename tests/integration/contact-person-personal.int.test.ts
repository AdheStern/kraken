// tests/integration/contact-person-personal.int.test.ts
// Datos personales de una persona de contacto en listas (decisión 2026-12-01): solo quien gestiona el catálogo
// comercial (Administración, administrador del sistema) los edita y los ve, como hasta ahora.
import { afterAll, describe, expect, it, vi } from "vitest";
import { updateContactPersonPersonal } from "@/features/customers/actions/update-contact-person-personal";
import { getContactPerson } from "@/features/customers/queries/get-contact-person";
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

async function person() {
  const s = String(Math.floor(Math.random() * 900_000) + 100_000);
  const customer = await db.customer.create({
    data: { name: `Personales ${s}` },
  });
  return db.$transaction((tx) =>
    createContactPosition(tx, { customerId: customer.id, name: `Luis ${s}` }),
  );
}

describe("datos personales de la persona de contacto", () => {
  it("Administración guarda varias y la columna de un valor queda con la principal", async () => {
    const position = await person();
    sessionUser = await createUserWithRoles(db, "Administración", [
      { code: "ADMINISTRACION" },
    ]);
    const saved = await updateContactPersonPersonal({
      personId: position.personId,
      emails: [{ value: "Luis@Gmail.com", type: "PERSONAL" }],
      phones: [
        { value: "+591 7000 0001", type: "MOVIL" },
        { value: "+591 7000 0002", type: "WHATSAPP", isPrimary: true },
      ],
    });
    expect(saved.ok).toBe(true);
    const row = await db.contactPerson.findUniqueOrThrow({
      where: { id: position.personId },
    });
    expect(row.personalEmails).toEqual([
      {
        value: "luis@gmail.com",
        type: "PERSONAL",
        label: null,
        isPrimary: true,
      },
    ]);
    const view = await getContactPerson(sessionUser, position.personId);
    expect(view?.personalPhones.map((p) => p.value)).toEqual([
      "+591 7000 0001",
      "+591 7000 0002",
    ]);
    const audits = await db.auditEvent.count({
      where: { entity: "core.persona_contacto", entityId: position.personId },
    });
    expect(audits).toBe(1);
  });

  it("el gerente general no los edita ni los ve", async () => {
    const position = await person();
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const denied = await updateContactPersonPersonal({
      personId: position.personId,
      emails: [{ value: "x@gmail.com" }],
      phones: [],
    });
    expect(denied).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    await db.contactPerson.update({
      where: { id: position.personId },
      data: {
        personalEmails: [{ value: "oculto@gmail.com", isPrimary: true }],
      },
    });
    const view = await getContactPerson(sessionUser, position.personId);
    expect(view?.personalEmails).toEqual([]);
  });
});
