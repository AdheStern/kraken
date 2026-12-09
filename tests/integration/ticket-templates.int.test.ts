// tests/integration/ticket-templates.int.test.ts
// Plantillas de ticket en Administración (AGENTS.md §2.6, §2.9; decisión 2026-12-09): el coordinador gestiona las
// de su área y no las de otra, el nombre es único por área, la lista de subtareas se reemplaza en orden y todo se
// audita.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { setTicketTemplateActive } from "@/features/tickets/actions/set-ticket-template-active";
import { upsertTicketTemplate } from "@/features/tickets/actions/upsert-ticket-template";
import type { TicketTemplateInput } from "@/features/tickets/schemas/ticket-template-schemas";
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

const code = () => randomUUID().slice(0, 8).toUpperCase();
const createArea = (name: string) =>
  db.area.create({ data: { code: code(), name } });

const draft = (
  areaId: string,
  overrides: Partial<TicketTemplateInput> = {},
): TicketTemplateInput => ({
  id: null,
  areaId,
  name: `Instalación de firewall ${code()}`,
  title: "Instalación de firewall",
  description: "Pedir al cliente la topología.",
  priority: "MEDIA",
  subtasks: [{ title: "Relevamiento" }, { title: "Configuración" }],
  ...overrides,
});

const subtasksOf = async (templateId: string) =>
  (
    await db.ticketTemplateSubtask.findMany({
      where: { templateId },
      orderBy: { order: "asc" },
    })
  ).map((s) => s.title);

describe("upsertTicketTemplate y setTicketTemplateActive", () => {
  it("el coordinador gestiona las de su área, en orden y auditadas", async () => {
    const net = await createArea("Redes");
    const soft = await createArea("Software");
    sessionUser = await createUserWithRoles(db, "Coordinador", [
      { code: "COORDINADOR_SOPORTE", areaId: net.id },
    ]);

    const created = await upsertTicketTemplate(draft(net.id));
    if (!created.ok) throw new Error(created.error.message);
    const id = created.data.id;
    expect(await subtasksOf(id)).toEqual(["Relevamiento", "Configuración"]);

    const edited = await upsertTicketTemplate(
      draft(net.id, {
        id,
        name: "Firewall",
        subtasks: [{ title: "Pruebas" }, { title: "Relevamiento" }],
      }),
    );
    expect(edited.ok).toBe(true);
    expect(await subtasksOf(id)).toEqual(["Pruebas", "Relevamiento"]);

    expect(await upsertTicketTemplate(draft(soft.id))).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(
      await upsertTicketTemplate(draft(soft.id, { id, name: "Firewall" })),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });

    expect((await setTicketTemplateActive({ id, isActive: false })).ok).toBe(
      true,
    );
    const audit = await db.auditEvent.findMany({
      where: { entity: "tickets.plantilla", entityId: id },
      select: { action: true },
      orderBy: { createdAt: "asc" },
    });
    expect(audit.map((a) => a.action)).toEqual(["CREAR", "EDITAR", "BAJA"]);
  });

  it("el nombre es único por área sin distinguir mayúsculas", async () => {
    const net = await createArea("Redes");
    sessionUser = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    expect(
      (await upsertTicketTemplate(draft(net.id, { name: "Alta VPN" }))).ok,
    ).toBe(true);
    expect(
      await upsertTicketTemplate(draft(net.id, { name: "alta vpn" })),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
  });

  it("un ingeniero no gestiona plantillas", async () => {
    const net = await createArea("Redes");
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: net.id },
    ]);
    expect(await upsertTicketTemplate(draft(net.id))).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
  });
});
