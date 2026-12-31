// tests/integration/ticket-sla.int.test.ts
// SLA contra la base (AGENTS.md §2.7, §7 sla.evaluate): las mediciones siguen el historial, se pausan con la
// espera del cliente, se cumplen al resolver, el aviso del 75 % sale una sola vez y al incumplir se escala una sola
// vez al gerente del área o, sin él, al GG; la política propia del cliente gana a la general; «SLA por vencer» lista los abiertos en riesgo.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { loadSlaWatchlist } from "@/features/dashboards/queries/load-sla-watchlist";
import type { Tx } from "@/server/db";
import { evaluateSla } from "@/server/sla/evaluate-sla";
import { changeTicketStatusRecord } from "@/server/tickets/change-ticket-status-record";
import { createTicketRecord } from "@/server/tickets/create-ticket-record";
import { setTicketScheduleRecord } from "@/server/tickets/set-ticket-schedule";
import { saveSlaPolicy } from "./sla-fixtures";
import {
  createCvFixture,
  createTestPrisma,
  createUserWithRoles,
} from "./test-db";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const T0 = new Date("2026-10-19T13:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const run = <T>(work: (tx: Tx) => Promise<T>) => db.$transaction(work);

beforeAll(async () => {
  // POR QUÉ: 24x7 para que el reloj no dependa del horario; la base de pruebas no trae políticas sembradas.
  await saveSlaPolicy(db, {
    modality: "H24X7",
    priority: "ALTA",
    firstResponseMinutes: 60,
    resolutionMinutes: 480,
  });
});

async function newTicket() {
  const f = await createCvFixture(db);
  return { ...(await openTicket(f)), areaId: f.area.id };
}

async function openTicket(f: Awaited<ReturnType<typeof createCvFixture>>) {
  const coordinator = await createUserWithRoles(db, "Coordinadora", [
    { code: "COORDINADOR_SOPORTE", areaId: f.area.id },
  ]);
  const engineer = await createUserWithRoles(db, "Ingeniera", [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
  const created = await run((tx) =>
    createTicketRecord(
      tx,
      coordinator,
      {
        kind: "SOPORTE",
        customerId: f.customer.id,
        cityId: f.city.id,
        areaIds: [f.area.id],
        projectId: null,
        bagId: null,
        priority: "ALTA",
        slaModality: "H24X7",
        title: "Caída del enlace",
        description: "Sin internet en la sucursal.",
        ownerId: engineer.id,
      },
      T0,
    ),
  );
  if (!created.ok) throw new Error(created.error.message);
  return { ticketId: created.data.ticketId, coordinator, engineer };
}

const measurements = async (ticketId: string) =>
  Object.fromEntries(
    (await db.slaMeasurement.findMany({ where: { ticketId } })).map((m) => [
      m.kind,
      m,
    ]),
  );

describe("SLA del ticket", () => {
  it("avisa una sola vez al 75 % de la primera respuesta, al encargado y al coordinador", async () => {
    const { ticketId, coordinator, engineer } = await newTicket();
    expect((await measurements(ticketId)).PRIMERA_RESPUESTA).toMatchObject({
      status: "EN_CURSO",
      targetMinutes: 60,
      elapsedMinutes: 0,
    });

    await evaluateSla(db, { now: () => at(50) });
    await evaluateSla(db, { now: () => at(55) });
    expect((await measurements(ticketId)).PRIMERA_RESPUESTA).toMatchObject({
      elapsedMinutes: 55,
      status: "EN_CURSO",
    });
    for (const userId of [engineer.id, coordinator.id])
      expect(
        await db.inboxItem.count({
          where: {
            userId,
            eventType: "SLA_ALERTA",
            link: `/tickets/${ticketId}`,
          },
        }),
      ).toBe(1);
  });

  it("la espera del cliente pausa la resolución y resolver la cumple", async () => {
    const { ticketId, engineer } = await newTicket();
    const move = (
      to: "EN_PROGRESO" | "EN_ESPERA_CLIENTE" | "RESUELTO",
      minute: number,
    ) =>
      run((tx) =>
        changeTicketStatusRecord(tx, engineer, { ticketId, to }, at(minute)),
      );

    await move("EN_PROGRESO", 10);
    await move("EN_ESPERA_CLIENTE", 40);
    let sla = await measurements(ticketId);
    expect(sla.PRIMERA_RESPUESTA).toMatchObject({
      status: "CUMPLIDO",
      elapsedMinutes: 10,
    });
    expect(sla.RESOLUCION).toMatchObject({
      status: "PAUSADO",
      elapsedMinutes: 40,
      dueAt: null,
    });

    await move("EN_PROGRESO", 200);
    await move("RESUELTO", 260);
    sla = await measurements(ticketId);
    expect(sla.RESOLUCION).toMatchObject({
      status: "CUMPLIDO",
      elapsedMinutes: 100,
      metAt: at(260),
    });
  });

  it("programar mueve el reloj a su fecha; solo quien asigna el encargado y antes de empezar", async () => {
    const { ticketId, coordinator, engineer } = await newTicket();
    const schedule = (
      user: typeof coordinator,
      scheduledFor: Date | null,
      minute: number,
    ) =>
      run((tx) =>
        setTicketScheduleRecord(
          tx,
          user,
          { ticketId, scheduledFor },
          at(minute),
        ),
      );
    await evaluateSla(db, { now: () => at(50) });
    expect(await schedule(engineer, at(5000), 55)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await schedule(coordinator, at(10), 55)).toMatchObject({
      error: { code: "VALIDATION" },
    });
    expect(await schedule(coordinator, at(5000), 55)).toMatchObject({
      ok: true,
    });
    expect((await measurements(ticketId)).PRIMERA_RESPUESTA).toMatchObject({
      status: "EN_CURSO",
      elapsedMinutes: 0,
      dueAt: at(5060),
      alertedAt: null,
    });

    // Guardar la misma fecha no vuelve a avisar.
    await schedule(coordinator, at(5000), 56);
    const notices = await db.inboxItem.findMany({
      where: { userId: engineer.id, eventType: "TICKET_PROGRAMADO" },
    });
    expect(notices).toHaveLength(1);
    // T0 + 5000 min = 23/10/2026 00:20 UTC, 20:20 del día anterior en La Paz.
    expect(notices[0].title).toContain("22/10/2026 a las 20:20");

    const move = (to: "EN_PROGRESO" | "RESUELTO", minute: number) =>
      run((tx) =>
        changeTicketStatusRecord(tx, engineer, { ticketId, to }, at(minute)),
      );
    await move("EN_PROGRESO", 5010);
    expect(await schedule(coordinator, null, 5020)).toMatchObject({
      error: { code: "INVALID_STATE" },
    });
    await move("RESUELTO", 5180);
    const sla = await measurements(ticketId);
    expect(sla.PRIMERA_RESPUESTA.elapsedMinutes).toBe(10);
    expect(sla.RESOLUCION).toMatchObject({
      status: "CUMPLIDO",
      elapsedMinutes: 180,
    });
  });

  it("la política propia del cliente reemplaza a la general", async () => {
    const f = await createCvFixture(db);
    await saveSlaPolicy(db, {
      customerId: f.customer.id,
      modality: "H24X7",
      priority: "ALTA",
      firstResponseMinutes: 15,
      resolutionMinutes: 120,
    });
    const { ticketId } = await openTicket(f);
    const sla = await measurements(ticketId);
    expect(sla.PRIMERA_RESPUESTA.targetMinutes).toBe(15);
    expect(sla.RESOLUCION.targetMinutes).toBe(120);
  });

  const escalations = (userId: string, ticketId: string) =>
    db.inboxItem.count({
      where: {
        userId,
        eventType: "SLA_ESCALADO",
        link: `/tickets/${ticketId}`,
      },
    });

  it("al incumplir escala una sola vez al gerente del área", async () => {
    const { ticketId, areaId } = await newTicket();
    const manager = await createUserWithRoles(db, "Gerente", [
      { code: "GERENTE_AREA", areaId },
    ]);
    await evaluateSla(db, { now: () => at(50) });
    expect(await escalations(manager.id, ticketId)).toBe(0);
    await evaluateSla(db, { now: () => at(70) });
    await evaluateSla(db, { now: () => at(90) });
    expect(await escalations(manager.id, ticketId)).toBe(1);
    expect(
      (await measurements(ticketId)).PRIMERA_RESPUESTA.escalatedAt,
    ).toEqual(at(70));
  });

  it("sin gerente del área escala al GG", async () => {
    const general = await createUserWithRoles(db, "GG", [
      { code: "GERENTE_GENERAL" },
    ]);
    const { ticketId } = await newTicket();
    await evaluateSla(db, { now: () => at(70) });
    expect(await escalations(general.id, ticketId)).toBe(1);
  });
  it("«SLA por vencer» lista el ticket abierto desde el aviso y, al incumplir, entre los vencidos", async () => {
    const { ticketId, coordinator } = await newTicket();
    const mine = async () => {
      const list = await loadSlaWatchlist(coordinator, {
        areaId: null,
        cityId: null,
      });
      const ids = (g: typeof list.dueSoon) =>
        g.top.filter((r) => r.ticketId === ticketId).map((r) => r.sla.kind);
      return { dueSoon: ids(list.dueSoon), overdue: ids(list.overdue) };
    };
    await evaluateSla(db, { now: () => at(30) });
    expect(await mine()).toEqual({ dueSoon: [], overdue: [] });
    await evaluateSla(db, { now: () => at(50) });
    expect(await mine()).toEqual({
      dueSoon: ["PRIMERA_RESPUESTA"],
      overdue: [],
    });
    await evaluateSla(db, { now: () => at(70) });
    expect(await mine()).toEqual({
      dueSoon: [],
      overdue: ["PRIMERA_RESPUESTA"],
    });
  });
});
