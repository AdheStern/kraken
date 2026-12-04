// tests/integration/tickets-export.int.test.ts
// Exportación de la lista de tickets (AGENTS.md §5, regla 7): mismos filtros y orden que la pantalla, sin
// paginar, y cada quien exporta solo los tickets que ve.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { ticketsSheet } from "@/features/tickets/export/tickets-sheet";
import { listTicketsForExport } from "@/features/tickets/queries/list-tickets-for-export";
import { parseTicketListParams } from "@/features/tickets/schemas/ticket-list-params";
import type { TicketStatus } from "@/generated/prisma/enums";
import {
  createCvFixture,
  createTestPrisma,
  createUserWithRoles,
} from "./test-db";
import { lp } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

async function fixture() {
  const f = await createCvFixture(db);
  const prefix = `EXP${randomUUID().slice(0, 8)}`;
  const engineer = await createUserWithRoles(db, "Ing. Export", [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
  const project = await db.project.create({
    data: {
      name: `Proyecto ${prefix}`,
      customerId: f.customer.id,
      createdById: f.userId,
    },
  });
  const ticket = (title: string, status: TicketStatus, extra = {}) =>
    db.ticket.create({
      data: {
        kind: "SOPORTE",
        customerId: f.customer.id,
        cityId: f.city.id,
        priority: "ALTA",
        slaModality: "H8X5",
        title: `${prefix} ${title}`,
        description: "Prueba",
        status,
        createdById: f.userId,
        createdAt: lp("2026-11-02 09:15"),
        areas: { create: { areaId: f.area.id } },
        ...extra,
      },
    });
  const mine = await ticket("propio", "EN_PROGRESO", {
    ownerId: engineer.id,
    projectId: project.id,
  });
  const other = await ticket("ajeno", "CERRADO", {
    closedAt: lp("2026-11-03 18:00"),
  });
  const gg = await createUserWithRoles(db, "GG", [{ code: "GERENTE_GENERAL" }]);
  return { prefix, engineer, gg, project, mine, other };
}

const params = (raw: Record<string, string>) => parseTicketListParams(raw);

describe("listTicketsForExport", () => {
  it("exporta todo lo filtrado, en el orden de la lista y sin paginar", async () => {
    const f = await fixture();
    const rows = await listTicketsForExport(
      f.gg,
      params({
        q: f.prefix,
        orden: "numero",
        dir: "asc",
        filas: "10",
        pagina: "9",
      }),
    );
    expect(rows.map((r) => r.number)).toEqual([f.mine.number, f.other.number]);
    const closed = await listTicketsForExport(
      f.gg,
      params({ q: f.prefix, estado: "CERRADO" }),
    );
    expect(closed.map((r) => r.number)).toEqual([f.other.number]);
    const inProject = await listTicketsForExport(
      f.gg,
      params({ q: f.prefix }),
      f.project.id,
    );
    expect(inProject).toMatchObject([{ projectName: `Proyecto ${f.prefix}` }]);
  });

  it("el ingeniero exporta solo los tickets que ve", async () => {
    const f = await fixture();
    const rows = await listTicketsForExport(
      f.engineer,
      params({ q: f.prefix }),
    );
    expect(rows.map((r) => r.number)).toEqual([f.mine.number]);
  });

  it("la hoja lleva etiquetas en español y fechas en hora de La Paz", async () => {
    const f = await fixture();
    const rows = await listTicketsForExport(
      f.gg,
      params({ q: f.prefix, estado: "CERRADO" }),
    );
    expect(ticketsSheet(rows).rows[0]).toMatchObject({
      priority: "Alta",
      owner: "Sin encargado",
      created: "02/11/2026 09:15",
      closed: "03/11/2026 18:00",
    });
  });
});
