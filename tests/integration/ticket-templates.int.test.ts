// tests/integration/ticket-templates.int.test.ts
// Plantillas de ticket en Administración (AGENTS.md §2.6, §2.9; decisión 2026-12-09): el coordinador gestiona las
// de su área y no las de otra, el nombre es único por área, la lista de subtareas se reemplaza en orden y todo se
// audita. Al crear un ticket con una plantilla nacen sus subtareas sin asignar y en orden.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createTicket } from "@/features/tickets/actions/create-ticket";
import { setTicketTemplateActive } from "@/features/tickets/actions/set-ticket-template-active";
import { upsertTicketTemplate } from "@/features/tickets/actions/upsert-ticket-template";
import type { TicketTemplateInput } from "@/features/tickets/schemas/ticket-template-schemas";
import type { SessionUser } from "@/server/authz/roles";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";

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

describe("createTicket con plantilla", () => {
  async function setup() {
    const net = await createArea("Redes");
    const soft = await createArea("Software");
    sessionUser = await createUserWithRoles(db, "Coordinador", [
      { code: "COORDINADOR_SOPORTE", areaId: net.id },
      { code: "COORDINADOR_SOPORTE", areaId: soft.id },
    ]);
    const created = await upsertTicketTemplate(
      draft(net.id, {
        subtasks: [
          { title: "Relevamiento" },
          { title: "Configuración" },
          { title: "Pruebas" },
        ],
      }),
    );
    if (!created.ok) throw new Error(created.error.message);
    const city = await createCity(db);
    const customer = await db.customer.create({
      data: { name: `Cliente ${code()}` },
    });
    const ticket = (areaIds: string[], templateId: string) =>
      createTicket({
        kind: "SOPORTE",
        customerId: customer.id,
        cityId: city.id,
        areaIds,
        projectId: null,
        bagId: null,
        priority: "ALTA",
        slaModality: "H8X5",
        title: "Firewall del cliente",
        description: "Instalar el firewall.",
        ownerId: null,
        requestId: null,
        templateId,
      });
    return { net, soft, templateId: created.data.id, ticket };
  }

  it("crea las subtareas sin asignar y en el orden de la plantilla", async () => {
    const { net, templateId, ticket } = await setup();
    const result = await ticket([net.id], templateId);
    if (!result.ok) throw new Error(result.error.message);
    const subtasks = await db.subtask.findMany({
      where: { ticketId: result.data.ticketId },
      orderBy: { createdAt: "asc" },
    });
    expect(subtasks.map((s) => s.title)).toEqual([
      "Relevamiento",
      "Configuración",
      "Pruebas",
    ]);
    expect(subtasks.every((s) => s.assigneeId === null)).toBe(true);
    expect(subtasks.every((s) => s.status === "PENDIENTE")).toBe(true);
  });

  it("rechaza una plantilla de otra área o dada de baja sin crear nada", async () => {
    const { net, soft, templateId, ticket } = await setup();
    expect(await ticket([soft.id], templateId)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    await setTicketTemplateActive({ id: templateId, isActive: false });
    expect(await ticket([net.id], templateId)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
    expect(
      await db.ticket.count({
        where: { areas: { some: { areaId: { in: [net.id, soft.id] } } } },
      }),
    ).toBe(0);
  });
});
