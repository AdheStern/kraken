// tests/integration/major-incidents.int.test.ts
// Incidente mayor (AGENTS.md §2.6, §2.11; decisión 2026-12-10): crea un ticket por cliente, replica cada
// actualización como comentario público y avisa al portal, y al resolverse lleva a RESUELTO los elegibles (con su
// ciclo de conformidad) sin cerrar ninguno. Solo lo gestiona quien crea tickets en sus áreas.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createIncidentTickets } from "@/features/tickets/actions/create-incident-tickets";
import { createMajorIncident } from "@/features/tickets/actions/create-major-incident";
import { linkTicketToIncident } from "@/features/tickets/actions/link-ticket-to-incident";
import { postIncidentUpdate } from "@/features/tickets/actions/post-incident-update";
import { resolveMajorIncident } from "@/features/tickets/actions/resolve-major-incident";
import type { SessionUser } from "@/server/authz/roles";
import { createCity, createTestPrisma, createUserWithRoles } from "./test-db";
import { createPortalAccount } from "./ticket-fixtures";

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

let world: Awaited<ReturnType<typeof createWorld>>;
beforeAll(async () => {
  world = await createWorld();
});

async function createWorld() {
  const area = await db.area.create({
    data: { code: randomUUID().slice(0, 8), name: "Redes" },
  });
  const city = await createCity(db);
  const [acme, globex] = await Promise.all(
    ["ACME", "Globex"].map((name) =>
      db.customer.create({ data: { name: `${name} ${randomUUID()}` } }),
    ),
  );
  const coordinator = await createUserWithRoles(db, "Coordinadora", [
    { code: "COORDINADOR_SOPORTE", areaId: area.id },
  ]);
  const engineer = await createUserWithRoles(db, "Ingeniero", [
    { code: "INGENIERO", areaId: area.id },
  ]);
  const portalId = await createPortalAccount(db, acme.id);
  return { area, city, acme, globex, coordinator, engineer, portalId };
}

async function newIncident(title = "Caída del enlace de datos") {
  sessionUser = world.coordinator;
  const result = await createMajorIncident({
    title,
    publicDescription: "El enlace principal no responde; trabajamos en ello.",
    internalNotes: "El proveedor de fibra confirmó un corte.",
    technologyId: null,
    areaIds: [world.area.id],
    priority: "ALTA",
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.data.incidentId;
}

async function ticketsFor(incidentId: string) {
  sessionUser = world.coordinator;
  const result = await createIncidentTickets({
    incidentId,
    customerIds: [world.acme.id, world.globex.id],
    cityId: world.city.id,
    slaModality: "H8X5",
    ownerId: world.engineer.id,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
}

describe("incidente mayor", () => {
  it("crea un ticket enlazado por cliente con los datos del incidente", async () => {
    const incidentId = await newIncident();
    const created = await ticketsFor(incidentId);
    const tickets = await db.ticket.findMany({
      where: { id: { in: created.map((t) => t.ticketId) } },
    });
    expect(tickets).toHaveLength(2);
    for (const ticket of tickets) {
      expect(ticket).toMatchObject({
        majorIncidentId: incidentId,
        status: "ASIGNADO",
        priority: "ALTA",
        title: "Caída del enlace de datos",
      });
    }
  });

  it("replica la actualización como comentario público y avisa al portal", async () => {
    const incidentId = await newIncident();
    const created = await ticketsFor(incidentId);
    const result = await postIncidentUpdate({
      incidentId,
      body: "El proveedor estima el arreglo a las 18:00.",
    });
    expect(result).toMatchObject({ ok: true });
    for (const { ticketId } of created) {
      const comments = await db.comment.findMany({ where: { ticketId } });
      expect(comments).toEqual([
        expect.objectContaining({
          body: "El proveedor estima el arreglo a las 18:00.",
          isPublic: true,
          authorId: world.coordinator.id,
        }),
      ]);
    }
    const notice = await db.inboxItem.findFirstOrThrow({
      where: { userId: world.portalId, eventType: "INCIDENTE_MAYOR" },
      orderBy: { createdAt: "desc" },
    });
    expect(notice.link).toBe("/cliente");
    expect(notice.body).not.toContain("proveedor de fibra");
  });

  it("resuelve los elegibles, omite el resto, nunca cierra y abre la conformidad", async () => {
    const incidentId = await newIncident();
    const created = await ticketsFor(incidentId);
    const orphan = await db.ticket.create({
      data: {
        kind: "SOPORTE",
        customerId: world.globex.id,
        cityId: world.city.id,
        priority: "MEDIA",
        slaModality: "H8X5",
        title: "Sin encargado",
        description: "Prueba",
        createdById: world.coordinator.id,
        majorIncidentId: incidentId,
        areas: { create: { areaId: world.area.id } },
      },
    });
    sessionUser = world.coordinator;
    const result = await resolveMajorIncident({
      incidentId,
      summary: "El proveedor restableció la fibra.",
    });
    if (!result.ok) throw new Error(result.error.message);
    expect(result.data.resolved).toHaveLength(2);
    expect(result.data.skipped).toEqual([
      { number: orphan.number, reason: "SIN_ENCARGADO" },
    ]);
    const tickets = await db.ticket.findMany({
      where: { majorIncidentId: incidentId },
      select: { id: true, status: true, conformity: true, customerId: true },
    });
    expect(tickets.some((t) => t.status === "CERRADO")).toBe(false);
    const acme = tickets.find((t) => t.customerId === world.acme.id);
    expect(acme).toMatchObject({ status: "RESUELTO", conformity: "PENDIENTE" });
    const events = await db.ticketStatusEvent.findMany({
      where: { ticketId: created[0].ticketId },
      orderBy: { occurredAt: "asc" },
      select: { toStatus: true },
    });
    expect(events.map((e) => e.toStatus)).toEqual([
      "NUEVO",
      "ASIGNADO",
      "EN_PROGRESO",
      "RESUELTO",
    ]);
    const incident = await db.majorIncident.findUniqueOrThrow({
      where: { id: incidentId },
    });
    expect(incident.status).toBe("RESUELTO");
  });

  it("un ingeniero sin permiso de gestión recibe FORBIDDEN", async () => {
    const incidentId = await newIncident();
    sessionUser = world.engineer;
    expect(
      await postIncidentUpdate({ incidentId, body: "Hola" }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    expect(
      await resolveMajorIncident({ incidentId, summary: "Listo" }),
    ).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
  });

  it("no enlaza un ticket que ya es de otro incidente", async () => {
    const first = await newIncident("Incidente A");
    const [ticket] = await ticketsFor(first);
    const second = await newIncident("Incidente B");
    sessionUser = world.coordinator;
    expect(
      await linkTicketToIncident({
        incidentId: second,
        ticketId: ticket.ticketId,
      }),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
  });
});
