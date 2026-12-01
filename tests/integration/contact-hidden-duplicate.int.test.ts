// tests/integration/contact-hidden-duplicate.int.test.ts
// Aviso anónimo de duplicados (decisión 2026-11-30): si el contacto que se va a crear existe en un área que quien crea
// no ve, se avisa que existe sin sus datos; solo por correo o teléfono exactos, nunca por nombre.
import { afterAll, describe, expect, it, vi } from "vitest";
import { findContactDuplicates } from "@/features/admin/actions/find-contact-duplicates";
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
  const stamp = String(Math.floor(Math.random() * 900_000) + 100_000);
  const customer = await db.customer.create({
    data: { name: `Cliente oculto ${stamp}` },
  });
  const [mine, other] = await Promise.all(
    ["M", "O"].map((p) =>
      db.area.create({ data: { code: `H${p}${stamp}`, name: `Área ${p}` } }),
    ),
  );
  const email = `oculto.${stamp}@cliente.test`;
  const phone = `+591 7${stamp.slice(0, 3)} ${stamp.slice(3)}0`;
  await db.$transaction((tx) =>
    createContactPosition(tx, {
      customerId: customer.id,
      name: `Rosa Oculta ${stamp}`,
      emails: [{ value: email, isPrimary: true }],
      phones: [{ value: phone, isPrimary: true }],
      areaIds: [other.id],
    }),
  );
  return { stamp, mine, other, email, phone };
}

describe("findContactDuplicates con un contacto fuera del alcance", () => {
  it("avisa por correo o teléfono sin devolver sus datos", async () => {
    const { stamp, mine, email, phone } = await setup();
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: mine.id },
    ]);
    const byEmail = await findContactDuplicates({
      name: "Nadie Parecido",
      emails: [email.toUpperCase()],
      phones: [],
    });
    expect(byEmail).toEqual({
      ok: true,
      data: { matches: [], hiddenMatch: true },
    });
    const byPhone = await findContactDuplicates({
      name: "Nadie Parecido",
      emails: [],
      phones: [phone.replace(/\D/g, "").slice(3)],
    });
    expect(byPhone.ok && byPhone.data.hiddenMatch).toBe(true);
    const byName = await findContactDuplicates({
      name: `Rosa Oculta ${stamp}`,
      emails: [],
      phones: [],
    });
    expect(byName).toEqual({
      ok: true,
      data: { matches: [], hiddenMatch: false },
    });
  });

  it("quien gestiona contactos lo ve en la lista, sin aviso anónimo", async () => {
    const { mine, email } = await setup();
    sessionUser = await createUserWithRoles(db, "Gerente", [
      { code: "GERENTE_AREA", areaId: mine.id },
    ]);
    const result = await findContactDuplicates({
      name: "Nadie Parecido",
      emails: [email],
      phones: [],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.hiddenMatch).toBe(false);
    expect(result.data.matches).toHaveLength(1);
  });

  it("si el contacto está en su área lo lista y no lo cuenta como oculto", async () => {
    const { other, email } = await setup();
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: other.id },
    ]);
    const result = await findContactDuplicates({
      name: "Nadie Parecido",
      emails: [email],
      phones: [],
    });
    expect(result.ok && result.data).toMatchObject({ hiddenMatch: false });
    expect(result.ok && result.data.matches).toHaveLength(1);
  });
});
