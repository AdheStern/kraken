// tests/integration/contact-points-search.int.test.ts
// Búsqueda y duplicados sobre las listas de correos y teléfonos (decisión 2026-12-01): la libreta encuentra por un
// correo que no es el principal y por los dígitos de un teléfono escritos sin espacios, y el aviso de duplicados
// salta por cualquier entrada de la lista.
import { afterAll, describe, expect, it, vi } from "vitest";
import { findContactDuplicates } from "@/features/admin/actions/find-contact-duplicates";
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

const point = (value: string, isPrimary = false) => ({
  value,
  type: null,
  label: null,
  isPrimary,
});

async function contactWithLists() {
  const s = String(Math.floor(Math.random() * 900_000) + 100_000);
  const customer = await db.customer.create({
    data: { name: `Búsqueda ${s}` },
  });
  const secondary = `soporte.${s}@cliente.test`;
  const mobile = `+591 7${s.slice(0, 3)} ${s.slice(3)}9`;
  await db.$transaction((tx) =>
    createContactPosition(tx, {
      customerId: customer.id,
      name: `Ana Listas ${s}`,
      email: `ana.${s}@cliente.test`,
      emails: [point(`ana.${s}@cliente.test`, true), point(secondary)],
      phone: "+591 2 244 0011",
      phones: [point("+591 2 244 0011", true), point(mobile)],
    }),
  );
  return { s, secondary, mobile };
}

const filters = (query: string) => ({
  query,
  customerId: null,
  supplierId: null,
  areaId: null,
  userId: null,
  onlyActive: true,
});

describe("listas de correos y teléfonos en búsquedas y duplicados", () => {
  it("la libreta encuentra por un correo secundario y por los dígitos de un teléfono", async () => {
    const { s, secondary, mobile } = await contactWithLists();
    const gg = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const byEmail = await listContacts(gg, filters(secondary.toUpperCase()));
    expect(byEmail.map((c) => c.name)).toEqual([`Ana Listas ${s}`]);
    const byDigits = await listContacts(
      gg,
      filters(mobile.replace(/\D/g, "").slice(3)),
    );
    expect(byDigits.map((c) => c.name)).toEqual([`Ana Listas ${s}`]);
    expect(byDigits[0].emails.map((e) => e.value)).toContain(secondary);
  });

  it("el aviso de duplicados salta por una entrada que no es la principal", async () => {
    const { s, mobile } = await contactWithLists();
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const result = await findContactDuplicates({
      name: "Nadie Igual",
      emails: [],
      phones: [mobile.replace(/\D/g, "").slice(3)],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.matches.map((m) => [m.name, m.reasons])).toEqual([
      [`Ana Listas ${s}`, ["TELEFONO"]],
    ]);
  });
});
