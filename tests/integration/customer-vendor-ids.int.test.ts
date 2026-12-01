// tests/integration/customer-vendor-ids.int.test.ts
// IDs de cliente por fabricante (decisión 2026-11-30): se guardan como JSON en core.cliente.ids_fabricante, se releen
// en la ficha y se rechaza una tecnología que no está en el catálogo (el JSON no tiene FK).
import { afterAll, describe, expect, it, vi } from "vitest";
import { upsertCustomer } from "@/features/admin/actions/upsert-customer";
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

const stamp = () => String(Date.now()).slice(-7);

const baseCustomer = (name: string) => ({
  id: null,
  name,
  taxId: "",
  emails: [],
  phones: [],
  address: "",
  country: "Bolivia",
  industryId: null,
  companyType: null,
  municipalityId: null,
});

describe("IDs de cliente por fabricante", () => {
  it("guarda varios IDs por tecnología, descarta los vacíos y los relee en la ficha", async () => {
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const s = stamp();
    const tech = await db.technology.create({ data: { name: `FAB ${s}` } });
    const saved = await upsertCustomer({
      ...baseCustomer(`Cliente IDs ${s}`),
      vendorIds: [
        { technologyId: tech.id, label: "Tenant", value: " contoso " },
        { technologyId: tech.id, label: "Partner ID", value: "998877" },
        { technologyId: tech.id, label: "", value: "  " },
      ],
    });
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const detail = await getCustomer(sessionUser, saved.data.id);
    expect(detail?.vendorIds).toEqual([
      { technologyId: tech.id, label: "Tenant", value: "contoso" },
      { technologyId: tech.id, label: "Partner ID", value: "998877" },
    ]);
  });

  it("rechaza una tecnología que no está en el catálogo", async () => {
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const result = await upsertCustomer({
      ...baseCustomer(`Cliente IDs malo ${stamp()}`),
      vendorIds: [
        {
          technologyId: "0190a1b2-0000-7000-8000-00000000dead",
          label: null,
          value: "x",
        },
      ],
    });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
  });

  it("la base rechaza un ids_fabricante que no es una lista", async () => {
    const customer = await db.customer.create({
      data: { name: `Cliente CHECK ${stamp()}` },
    });
    await expect(
      db.customer.update({
        where: { id: customer.id },
        data: { vendorIds: { tenant: "x" } },
      }),
    ).rejects.toThrow();
  });
});
