// tests/integration/customer-service-summary.int.test.ts
// «Tu servicio» del Inicio del portal contra la base (AGENTS.md §2.11, §6): flujo de tickets y cumplimiento de SLA
// del mes, solo con los tickets de la empresa de la cuenta (regla 7).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getCustomerServiceSummary } from "@/features/tickets/queries/get-customer-service-summary";
import type { SessionUser } from "@/server/authz/roles";
import { saveSlaPolicy } from "./sla-fixtures";
import { createTestPrisma } from "./test-db";
import { createTicketFixture, lp } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const JUNE_2032 = { now: () => lp("2032-06-15T10:00") };
let own: Awaited<ReturnType<typeof createTicketFixture>>;

function account(customerId: string): SessionUser {
  return {
    id: "cuenta-cliente",
    name: "Soporte ACME",
    email: "soporte@acme.test",
    image: null,
    roles: [{ code: "CLIENTE", areaId: null }],
    customer: {
      customerId,
      seesBags: false,
      requestsWork: false,
      comments: false,
    },
  };
}

async function resolveIn(
  f: Awaited<ReturnType<typeof createTicketFixture>>,
  status: "CUMPLIDO" | "INCUMPLIDO",
) {
  await db.ticket.update({
    where: { id: f.ticket.id },
    data: {
      status: "RESUELTO",
      createdAt: lp("2032-05-10T08:00"),
      firstResponseAt: lp("2032-05-10T09:00"),
      resolvedAt: lp("2032-05-10T12:00"),
    },
  });
  const policy = await saveSlaPolicy(db, {
    modality: "H8X5",
    priority: "MEDIA",
    firstResponseMinutes: 240,
    resolutionMinutes: 480,
  });
  await db.slaMeasurement.create({
    data: {
      ticketId: f.ticket.id,
      policyId: policy.id,
      kind: "RESOLUCION",
      status,
      targetMinutes: 480,
      elapsedMinutes: 240,
    },
  });
}

beforeAll(async () => {
  own = await createTicketFixture(db, [{ modality: "H8X5", minutes: 600 }]);
  const other = await createTicketFixture(db, [
    { modality: "H8X5", minutes: 600 },
  ]);
  await resolveIn(own, "CUMPLIDO");
  await resolveIn(other, "INCUMPLIDO");
});

describe("servicio del mes en el portal", () => {
  it("resume el mes pedido solo con los tickets de su empresa", async () => {
    const summary = await getCustomerServiceSummary(
      account(own.customer.id),
      "2032-05",
      JUNE_2032,
    );
    expect(summary.period.label).toBe("mayo 2032");
    expect(summary.flow).toMatchObject({
      created: 1,
      resolved: 1,
      resolutionPct: 100,
      avgFirstResponseMinutes: 60,
      avgResolutionMinutes: 240,
    });
    expect(summary.sla.resolution).toMatchObject({ measured: 1, met: 1 });
    expect(summary).toMatchObject({
      previousMonth: "2032-04",
      nextMonth: "2032-06",
    });
  });

  it("un mes futuro o inválido muestra el mes en curso, sin mes siguiente", async () => {
    for (const mes of ["2032-07", "mayo", undefined]) {
      const summary = await getCustomerServiceSummary(
        account(own.customer.id),
        mes,
        JUNE_2032,
      );
      expect(summary.period.label).toBe("junio 2032");
      expect(summary.nextMonth).toBeNull();
      expect(summary.flow.created).toBe(0);
    }
  });
});
