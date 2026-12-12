// tests/integration/customer-sla-report.int.test.ts
// Informe mensual de SLA de un cliente contra la base (AGENTS.md §2.7, decisión 2026-12-12): tickets resueltos en el
// mes con cada SLA, su motivo y la espera del cliente; solo los que quien descarga ve (regla 7).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getCustomerSlaReport } from "@/features/sla/queries/get-customer-sla-report";
import { saveSlaPolicy } from "./sla-fixtures";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { createTicketFixture, lp } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const MAY = { year: 2032, month: 5 };
let f: Awaited<ReturnType<typeof createTicketFixture>>;

beforeAll(async () => {
  f = await createTicketFixture(db, [{ modality: "H8X5", minutes: 600 }]);
  await db.ticket.update({
    where: { id: f.ticket.id },
    data: {
      status: "RESUELTO",
      createdAt: lp("2032-05-10T08:00"),
      resolvedAt: lp("2032-05-11T12:00"),
    },
  });
  await db.ticketStatusEvent.createMany({
    data: [
      ["NUEVO", "2032-05-10T08:00"],
      ["EN_ESPERA_CLIENTE", "2032-05-10T10:00"],
      ["EN_PROGRESO", "2032-05-10T12:30"],
      ["RESUELTO", "2032-05-11T12:00"],
    ].map(([toStatus, at]) => ({
      ticketId: f.ticket.id,
      toStatus: toStatus as "NUEVO",
      occurredAt: lp(at),
    })),
  });
  const policy = await saveSlaPolicy(db, {
    modality: "H8X5",
    priority: "MEDIA",
    firstResponseMinutes: 240,
    resolutionMinutes: 480,
  });
  await db.slaMeasurement.createMany({
    data: [
      {
        kind: "PRIMERA_RESPUESTA",
        status: "CUMPLIDO",
        target: 240,
        elapsed: 120,
      },
      { kind: "RESOLUCION", status: "INCUMPLIDO", target: 480, elapsed: 600 },
    ].map((m) => ({
      ticketId: f.ticket.id,
      policyId: policy.id,
      kind: m.kind as "RESOLUCION",
      status: m.status as "CUMPLIDO",
      targetMinutes: m.target,
      elapsedMinutes: m.elapsed,
      ...(m.status === "INCUMPLIDO" && {
        breachCause: "ESPERA_REPUESTO" as const,
        breachById: f.userId,
        breachAt: new Date(),
      }),
    })),
  });
});

describe("informe mensual de SLA del cliente", () => {
  it("lista los resueltos del mes con cada SLA y la espera del cliente", async () => {
    const report = await getCustomerSlaReport(
      f.coordinator,
      f.customer.id,
      MAY,
    );
    expect(report?.period.label).toBe("mayo 2032");
    expect(report?.rows).toEqual([
      expect.objectContaining({
        number: f.ticket.number,
        firstResponse: expect.objectContaining({ status: "CUMPLIDO" }),
        resolution: expect.objectContaining({
          status: "INCUMPLIDO",
          elapsedMinutes: 600,
          breachCause: "ESPERA_REPUESTO",
        }),
        waitMinutes: 150,
      }),
    ]);
  });

  it("otro mes no trae el ticket y quien no lo ve tampoco", async () => {
    const june = await getCustomerSlaReport(f.coordinator, f.customer.id, {
      year: 2032,
      month: 6,
    });
    expect(june?.rows).toEqual([]);
    const outsider = await createUserWithRoles(db, "Ing ajeno", [
      { code: "INGENIERO", areaId: f.area.id },
    ]);
    const hidden = await getCustomerSlaReport(outsider, f.customer.id, MAY);
    expect(hidden?.rows).toEqual([]);
  });
});
