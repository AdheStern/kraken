// tests/integration/operations-dashboard.int.test.ts
// Tablero operativo contra la base (AGENTS.md §6, §2.9 "Tableros"): registros de HORAS-01 (§15.2) en marzo de
// 2031, flujo de tickets, SLA con sus causas de incumplimiento, espera del cliente, resolución, tardíos, fuera de
// horario, utilización por alcance y horas del periodo en curso.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { currentPeriodRef } from "@/domain/dashboards/period";
import { getOperationsDashboard } from "@/features/dashboards/queries/get-operations-dashboard";
import { postHourMovement } from "@/server/hours/post-hour-movement";
import { setSlaBreachCause } from "@/server/sla/set-sla-breach-cause";
import { saveSlaPolicy } from "./sla-fixtures";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { createTicketFixture, lp } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const MARCH = { kind: "MES" as const, year: 2031, index: 3 };
const afterMarch = { now: () => new Date("2031-04-02T12:00:00Z") };
let f: Awaited<ReturnType<typeof createTicketFixture>>;
let engineerA: Awaited<ReturnType<typeof createUserWithRoles>>;

async function engineer(name: string) {
  const user = await createUserWithRoles(db, name, [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
  await db.userProfile.update({
    where: { userId: user.id },
    data: { cityId: f.city.id },
  });
  return user;
}

async function entry(
  userId: string,
  start: string,
  end: string,
  isLate = false,
) {
  await db.timeEntry.create({
    data: {
      ticketId: f.ticket.id,
      userId,
      startedAt: lp(start),
      endedAt: lp(end),
      source: "MANUAL",
      isLate,
    },
  });
}

beforeAll(async () => {
  f = await createTicketFixture(db, [{ modality: "H8X5", minutes: 780 }]);
  engineerA = await engineer("Ing A");
  const engineerB = await engineer("Ing B");
  // HORAS-01 en marzo de 2031: viernes 14 y sábado 15.
  await entry(engineerA.id, "2031-03-14T17:30", "2031-03-14T18:00");
  await entry(engineerA.id, "2031-03-14T18:15", "2031-03-14T19:30");
  await entry(engineerB.id, "2031-03-15T10:00", "2031-03-15T10:40", true);
  await db.ticket.update({
    where: { id: f.ticket.id },
    data: {
      status: "CERRADO",
      createdAt: lp("2031-03-14T08:00"),
      resolvedAt: lp("2031-03-15T12:00"),
      closedAt: lp("2031-03-16T09:00"),
    },
  });
  const policy = await saveSlaPolicy(db, {
    modality: "H8X5",
    priority: "MEDIA",
    firstResponseMinutes: 240,
    resolutionMinutes: 1440,
  });
  for (const [kind, status] of [
    ["PRIMERA_RESPUESTA", "INCUMPLIDO"],
    ["RESOLUCION", "CUMPLIDO"],
  ] as const)
    await db.slaMeasurement.create({
      data: {
        ticketId: f.ticket.id,
        policyId: policy.id,
        kind,
        status,
        targetMinutes: 60,
      },
    });
  await db.$transaction((tx) =>
    postHourMovement(tx, {
      bagId: f.bags[0].id,
      kind: "CONSUMO",
      minutes: -270,
      actorId: f.userId,
      ticketId: f.ticket.id,
    }),
  );
  await db.pendingHours.create({
    data: {
      ticketId: f.ticket.id,
      customerId: f.customer.id,
      insideMinutes: 10,
      outsideMinutes: 20,
    },
  });
});

describe("tablero operativo", () => {
  it("la coordinadora ve los tickets y los ingenieros de su área", async () => {
    const board = await getOperationsDashboard(
      f.coordinator,
      { period: MARCH, areaId: null, cityId: null },
      afterMarch,
    );
    expect(board.sla).toEqual({
      firstResponse: { met: 0, missed: 1, pct: 0 },
      resolution: { met: 1, missed: 0, pct: 100 },
    });
    // REGLA: el mismo SLA, desglosado por cliente (§2.7).
    expect(board.slaByCustomer).toEqual([
      {
        customerId: f.customer.id,
        customerName: f.customer.name,
        firstResponse: { met: 0, missed: 1, pct: 0 },
        resolution: { met: 1, missed: 0, pct: 100 },
        missed: 1,
        flow: board.ticketFlow,
      },
    ]);
    // REGLA: sin primera respuesta registrada, resolver responde al cliente (§2.7): 28 h de calendario.
    expect(board.ticketFlow).toEqual({
      created: 1,
      resolved: 1,
      cancelled: 0,
      resolutionPct: 100,
      responded: 1,
      avgFirstResponseMinutes: 1680,
      resolvedInPeriod: 1,
      avgResolutionMinutes: 1680,
    });
    expect(board.medianResolutionMinutes).toBe(1680);
    // REGLA: elegir otro cliente deja el tablero sin sus tickets, horas ni ingenieros (§6).
    const other = await getOperationsDashboard(
      f.coordinator,
      {
        period: MARCH,
        areaId: null,
        cityId: null,
        customerId: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
      },
      afterMarch,
    );
    expect([
      other.ticketFlow.created,
      other.slaByCustomer.length,
      other.hours.consumedRealMinutes,
      other.utilization.length,
    ]).toEqual([0, 0, 0, 0]);
    const same = await getOperationsDashboard(
      f.coordinator,
      { period: MARCH, areaId: null, cityId: null, customerId: f.customer.id },
      afterMarch,
    );
    expect(same.ticketFlow).toEqual(board.ticketFlow);
    // REGLA: el origen «internos» deja fuera a los clientes; «todos» los vuelve a sumar (decisión 2026-12-12).
    const internal = await getOperationsDashboard(
      f.coordinator,
      { period: MARCH, areaId: null, cityId: null, origin: "INTERNOS" },
      afterMarch,
    );
    expect([internal.ticketFlow.created, internal.slaByCustomer]).toEqual([
      0,
      [],
    ]);
    const all = await getOperationsDashboard(
      f.coordinator,
      { period: MARCH, areaId: null, cityId: null, origin: "TODOS" },
      afterMarch,
    );
    expect(all.ticketFlow).toEqual(board.ticketFlow);
    expect([board.lateEntriesPct, board.outsideHoursPct]).toEqual([33.3, 69]);
    // REGLA: el consumo del ticket cuenta en el mes en que se cerró, junto a su tiempo real, aunque el
    // movimiento se registrara después (carga histórica, §6).
    expect(board.hours).toMatchObject({
      consumedWeightedMinutes: 270,
      consumedRealMinutes: 145,
      surchargeMinutes: 125,
      soldMinutes: 0,
    });
    // Marzo de 2031 tiene 21 días hábiles de 600 min en el horario de la ciudad del ingeniero.
    expect(
      board.utilization.map((u) => [
        u.name,
        u.loggedMinutes,
        u.capacityMinutes,
        u.pct,
      ]),
    ).toEqual([
      ["Ing A", 105, 12600, 0.8],
      ["Ing B", 40, 12600, 0.3],
    ]);
  });

  it("el ingeniero solo ve su propia utilización", async () => {
    const board = await getOperationsDashboard(
      engineerA,
      { period: MARCH, areaId: null, cityId: null },
      afterMarch,
    );
    expect(board.utilization.map((u) => u.name)).toEqual(["Ing A"]);
  });

  it("en el periodo en curso: lo vendido hoy y lo pendiente, sin el consumo del ticket cerrado en marzo", async () => {
    const today = { now: () => new Date() };
    const board = await getOperationsDashboard(
      f.coordinator,
      { period: currentPeriodRef("MES", today), areaId: null, cityId: null },
      today,
    );
    expect(board.hours).toEqual({
      soldMinutes: 780,
      consumedWeightedMinutes: 0,
      consumedRealMinutes: 0,
      expiredMinutes: 0,
      surchargeMinutes: 0,
      termUsedMinutes: 0,
      termTickets: 0,
      pendingMinutes: 30,
    });
    // Uso de las horas vendidas (decisión 2026-11-05): la bolsa del cliente y lo pendiente sin bolsa.
    expect(board.hoursUsage.byCustomer).toMatchObject([
      {
        bags: 1,
        soldMinutes: 780,
        consumedMinutes: 270,
        pendingMinutes: 30,
        usagePct: 34.6,
      },
    ]);
  });
  it("cuenta la causa del incumplimiento que indica quien gestiona el ticket", async () => {
    const view = () =>
      getOperationsDashboard(
        f.coordinator,
        { period: MARCH, areaId: null, cityId: null },
        afterMarch,
      );
    expect((await view()).slaBreachCauses).toEqual([
      { cause: null, count: 1, pct: 100 },
    ]);
    const save = (kind: "PRIMERA_RESPUESTA" | "RESOLUCION") =>
      db.$transaction((tx) =>
        setSlaBreachCause(
          tx,
          f.coordinator,
          { ticketId: f.ticket.id, kind, cause: "ESPERA_REPUESTO", note: null },
          new Date(),
        ),
      );
    // REGLA: solo un SLA incumplido lleva motivo (§2.7).
    expect(await save("RESOLUCION")).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
    expect(await save("PRIMERA_RESPUESTA")).toEqual({ ok: true, data: null });
    expect((await view()).slaBreachCauses).toEqual([
      { cause: "ESPERA_REPUESTO", count: 1, pct: 100 },
    ]);
  });
  it("mide la espera del cliente y la pausa que empezó con la resolución en riesgo", async () => {
    // Vie 14: nuevo 08:00, en progreso 08:30, en espera 14:00 (la resolución de 60 min ya vencida); sáb 15: 09:00.
    await db.ticketStatusEvent.createMany({
      data: [
        ["NUEVO", "2031-03-14T08:00"],
        ["EN_PROGRESO", "2031-03-14T08:30"],
        ["EN_ESPERA_CLIENTE", "2031-03-14T14:00"],
        ["EN_PROGRESO", "2031-03-15T09:00"],
        ["RESUELTO", "2031-03-15T12:00"],
      ].map(([toStatus, at]) => ({
        ticketId: f.ticket.id,
        toStatus: toStatus as "NUEVO",
        occurredAt: lp(at),
      })),
    });
    const { customerWait } = await getOperationsDashboard(
      f.coordinator,
      { period: MARCH, areaId: null, cityId: null },
      afterMarch,
    );
    // 19 h en pausa de 28 h de vida.
    expect(customerWait.total).toEqual({
      tickets: 1,
      withPause: 1,
      pausedPct: 67.9,
      latePauses: 1,
    });
    expect(customerWait.byCustomer).toEqual([
      expect.objectContaining({ id: f.customer.id, latePauses: 1 }),
    ]);
  });

  it("separa lo descontado en contratos por vigencia, con y sin tope (decisión 2026-12-12)", async () => {
    const g = await createTicketFixture(db, [
      {
        modality: "H8X5",
        minutes: 0,
        contract: { startsOn: "2031-01-01", uncapped: true },
      },
      {
        modality: "H8X5",
        minutes: 600,
        contract: { startsOn: "2031-01-01", uncapped: false },
      },
    ]);
    await db.ticket.update({
      where: { id: g.ticket.id },
      data: { status: "CERRADO", closedAt: lp("2031-05-20T09:00") },
    });
    for (const [bag, minutes] of [
      [g.bags[0], -270],
      [g.bags[1], -120],
    ] as const)
      await db.$transaction((tx) =>
        postHourMovement(tx, {
          bagId: bag.id,
          kind: "CONSUMO",
          minutes,
          actorId: g.userId,
          ticketId: g.ticket.id,
        }),
      );
    const board = await getOperationsDashboard(
      g.coordinator,
      {
        period: { kind: "MES", year: 2031, index: 5 },
        areaId: null,
        cityId: null,
      },
      { now: () => new Date("2031-06-02T12:00:00Z") },
    );
    expect(board.hours).toMatchObject({
      consumedWeightedMinutes: 0,
      termUsedMinutes: 390,
      termTickets: 1,
    });
    // REGLA: el sin tope suma a lo descontado, no al tope ni a su % (§2.4).
    expect(board.termUsage.byCustomer).toEqual([
      {
        key: g.customer.id,
        label: g.customer.name,
        contracts: 2,
        uncapped: 1,
        capMinutes: 600,
        usedMinutes: 390,
        periodMinutes: 390,
        capUsagePct: 20,
      },
    ]);
    expect(board.hoursUsage.byCustomer).toEqual([]);
  });
});
