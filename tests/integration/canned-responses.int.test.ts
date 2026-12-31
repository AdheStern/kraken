// tests/integration/canned-responses.int.test.ts
// Respuestas predefinidas (AGENTS.md §2.6, §2.9; decisión 2026-12-10): el coordinador gestiona las de su área, el
// nombre es único por área, todo se audita y el ticket ofrece las activas de sus áreas ya completadas, a quien lo
// comenta por dentro.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { createTicket } from "@/features/tickets/actions/create-ticket";
import { setCannedResponseActive } from "@/features/tickets/actions/set-canned-response-active";
import { upsertCannedResponse } from "@/features/tickets/actions/upsert-canned-response";
import { listCannedResponses } from "@/features/tickets/queries/list-canned-responses";
import { listTicketCannedResponses } from "@/features/tickets/queries/list-ticket-canned-responses";
import type { CannedResponseInput } from "@/features/tickets/schemas/canned-response-schemas";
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
  overrides: Partial<CannedResponseInput> = {},
): CannedResponseInput => ({
  id: null,
  areaId,
  name: `Pedido recibido ${code()}`,
  body: "Hola {{cliente}}: el ticket {{numero}} ({{titulo}}) está {{estado}}; lo atiende {{encargado}}.",
  isPublic: true,
  ...overrides,
});

describe("upsertCannedResponse y setCannedResponseActive", () => {
  it("el coordinador gestiona las de su área, auditadas y con alcance", async () => {
    const net = await createArea("Redes");
    const soft = await createArea("Software");
    sessionUser = await createUserWithRoles(db, "Coordinador", [
      { code: "COORDINADOR_SOPORTE", areaId: net.id },
    ]);
    const created = await upsertCannedResponse(draft(net.id));
    if (!created.ok) throw new Error(created.error.message);
    const id = created.data.id;
    expect(
      (await upsertCannedResponse(draft(net.id, { id, name: "Recibido" }))).ok,
    ).toBe(true);
    expect(await upsertCannedResponse(draft(soft.id))).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
    expect(
      await upsertCannedResponse(draft(net.id, { name: "recibido" })),
    ).toMatchObject({ ok: false, error: { code: "CONFLICT" } });
    expect((await setCannedResponseActive({ id, isActive: false })).ok).toBe(
      true,
    );

    const audit = await db.auditEvent.findMany({
      where: { entity: "tickets.respuesta_predefinida", entityId: id },
      select: { action: true },
      orderBy: { createdAt: "asc" },
    });
    expect(audit.map((a) => a.action)).toEqual(["CREAR", "EDITAR", "BAJA"]);
    const listed = await listCannedResponses(sessionUser);
    expect(listed.map((r) => r.id)).toContain(id);
    expect(listed.every((r) => r.areaName === "Redes")).toBe(true);
  });

  it("un ingeniero no gestiona respuestas", async () => {
    const net = await createArea("Redes");
    sessionUser = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: net.id },
    ]);
    expect(await upsertCannedResponse(draft(net.id))).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN" },
    });
  });
});

describe("listTicketCannedResponses", () => {
  it("ofrece las activas de las áreas del ticket con sus variables completadas", async () => {
    const net = await createArea("Redes");
    const soft = await createArea("Software");
    const coordinator = await createUserWithRoles(db, "Coordinador", [
      { code: "COORDINADOR_SOPORTE", areaId: net.id },
      { code: "COORDINADOR_SOPORTE", areaId: soft.id },
    ]);
    sessionUser = coordinator;
    const ok = async (input: CannedResponseInput) => {
      const result = await upsertCannedResponse(input);
      if (!result.ok) throw new Error(result.error.message);
      return result.data.id;
    };
    const used = await ok(draft(net.id, { isPublic: false }));
    const inactive = await ok(draft(net.id));
    await setCannedResponseActive({ id: inactive, isActive: false });
    await ok(draft(soft.id));

    const city = await createCity(db);
    const customer = await db.customer.create({
      data: { name: `Cliente ${code()}` },
    });
    const created = await createTicket({
      kind: "SOPORTE",
      customerId: customer.id,
      cityId: city.id,
      areaIds: [net.id],
      projectId: null,
      bagId: null,
      priority: "ALTA",
      slaModality: "H8X5",
      title: "VPN caída",
      description: "No conecta.",
      ownerId: null,
      requestId: null,
      templateId: null,
    });
    if (!created.ok) throw new Error(created.error.message);
    const { ticketId } = created.data;
    const ticketCode = (
      await db.ticket.findUniqueOrThrow({ where: { id: ticketId } })
    ).code;

    const options = await listTicketCannedResponses(coordinator, ticketId);
    expect(options.map((o) => o.id)).toEqual([used]);
    expect(options[0]).toMatchObject({
      isPublic: false,
      text: `Hola ${customer.name}: el ticket ${ticketCode} (VPN caída) está Nuevo; lo atiende por asignar.`,
    });

    const outsider = await createUserWithRoles(db, "Ingeniero", [
      { code: "INGENIERO", areaId: net.id },
    ]);
    expect(await listTicketCannedResponses(outsider, ticketId)).toEqual([]);
  });
});
