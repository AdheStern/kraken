// tests/integration/ticket-codes.int.test.ts
// Códigos de proyectos, tickets, solicitudes e incidentes (AGENTS.md §2.6, decisión 2026-12-31): cada proyecto numera
// los suyos, dos altas simultáneas no repiten código, el código no cambia y el número anterior se sigue encontrando.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { listTicketsForExport } from "@/features/tickets/queries/list-tickets-for-export";
import { parseTicketListParams } from "@/features/tickets/schemas/ticket-list-params";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { createTicketFixture } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

type Fixture = Awaited<ReturnType<typeof createTicketFixture>>;
let f: Fixture;
beforeAll(async () => {
  f = await createTicketFixture(db, []);
});

const createdAt = new Date("2026-12-31T12:00:00Z");

const project = () =>
  db.project.create({
    data: {
      name: "Capacitación",
      customerId: f.customer.id,
      createdById: f.userId,
      createdAt,
    },
  });

const ticket = (projectId: string | null, at = createdAt) =>
  db.ticket.create({
    data: {
      kind: projectId ? "PROYECTO" : "SOPORTE",
      projectId,
      customerId: f.customer.id,
      cityId: f.city.id,
      priority: "MEDIA",
      slaModality: "H8X5",
      title: "Sesión",
      description: "Sesión",
      createdById: f.userId,
      createdAt: at,
    },
  });

describe("códigos de tickets", () => {
  it("cada proyecto numera sus tickets desde 01, aunque se creen intercalados", async () => {
    const [a, b] = [await project(), await project()];
    expect(a.code).toMatch(/^PRY26-\d{3,}$/);
    const codes = [];
    for (const p of [a, b, a]) codes.push((await ticket(p.id)).code);
    expect(codes).toEqual([`${a.code}-01`, `${b.code}-01`, `${a.code}-02`]);
  });

  it("sin proyecto es de soporte y el año es el de La Paz", async () => {
    expect((await ticket(null)).code).toMatch(/^SOP26-\d{4,}$/);
    const lastNight = new Date("2027-01-01T03:59:00Z");
    expect((await ticket(null, lastNight)).code).toMatch(/^SOP26-/);
    const newYear = new Date("2027-01-01T04:00:00Z");
    expect((await ticket(null, newYear)).code).toMatch(/^SOP27-/);
  });

  it("altas simultáneas en un proyecto no repiten ni saltan códigos", async () => {
    const p = await project();
    const created = await Promise.all(
      Array.from({ length: 8 }, () => ticket(p.id)),
    );
    expect(created.map((t) => t.code).sort()).toEqual(
      Array.from({ length: 8 }, (_, i) => `${p.code}-0${i + 1}`),
    );
  });

  it("el código no cambia, tampoco si el ticket pasa a otro proyecto", async () => {
    const [a, b] = [await project(), await project()];
    const t = await ticket(a.id);
    await expect(
      db.ticket.update({ where: { id: t.id }, data: { code: "OTRO" } }),
    ).rejects.toThrow();
    const moved = await db.ticket.update({
      where: { id: t.id },
      data: { projectId: b.id },
    });
    expect(moved.code).toBe(t.code);
  });

  it("solicitudes e incidentes llevan su propia serie", async () => {
    const request = await db.ticketRequest.create({
      data: {
        title: "Impresora",
        description: "No imprime",
        areaId: f.area.id,
        requesterId: f.userId,
        createdAt,
      },
    });
    const incident = await db.majorIncident.create({
      data: {
        title: "Corte",
        publicDescription: "Corte general",
        priority: "ALTA",
        createdById: f.userId,
        createdAt,
      },
    });
    expect(request.code).toMatch(/^SOL26-\d{4,}$/);
    expect(incident.code).toMatch(/^INC26-\d{3,}$/);
  });

  it("se encuentra por el código o por su número anterior", async () => {
    const gg = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const t = await ticket((await project()).id);
    await db.ticket.update({
      where: { id: t.id },
      data: { previousNumber: 987654 },
    });
    for (const q of [t.code.toLowerCase(), "#987654"]) {
      const rows = await listTicketsForExport(gg, parseTicketListParams({ q }));
      expect(rows.map((r) => r.code)).toEqual([t.code]);
    }
  });
});
