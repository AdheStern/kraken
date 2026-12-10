// tests/integration/engineer-workload.int.test.ts
// Calendario de la semana y atenciones del ingeniero y del equipo contra la base (AGENTS.md §6, decisión
// 2026-12-10): el coordinador ve a los ingenieros de su área, el ingeniero solo a sí mismo, las atenciones caen en
// el día de La Paz y lo de tickets que no ve no se nombra. 2031 aísla los datos de otras pruebas.
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  getEngineerActivity,
  getTeamActivity,
} from "@/features/dashboards/queries/get-engineer-activity";
import { getWeeklyLoad } from "@/features/dashboards/queries/get-weekly-load";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { createTicket, createTicketFixture, lp } from "./ticket-fixtures";

vi.mock("@/server/db", async () => {
  const { createTestPrisma: create } = await import("./test-db");
  return { prisma: create() };
});

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const clock = { now: () => lp("2031-04-15T12:00") };
const WEEK = "2031-03-05";

async function logTime(
  ticketId: string,
  userId: string,
  start: string,
  end: string,
) {
  await db.timeEntry.create({
    data: {
      ticketId,
      userId,
      startedAt: lp(start),
      endedAt: lp(end),
      source: "MANUAL",
    },
  });
}

async function setup() {
  const f = await createTicketFixture(db, []);
  const elsewhere = await createTicketFixture(db, []);
  const ana = await createUserWithRoles(db, "Ana Ingeniera", [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
  const bruno = await createUserWithRoles(db, "Bruno Ingeniero", [
    { code: "INGENIERO", areaId: f.area.id },
  ]);
  const open = await createTicket(db, f, [], "EN_PROGRESO");
  await db.ticket.update({ where: { id: open.id }, data: { ownerId: ana.id } });
  await db.subtask.createMany({
    data: [
      {
        ticketId: open.id,
        title: "Revisar",
        assigneeId: bruno.id,
        createdById: f.userId,
      },
      {
        ticketId: open.id,
        title: "Hecha",
        assigneeId: bruno.id,
        status: "COMPLETADA",
        createdById: f.userId,
      },
    ],
  });
  // Lunes 3/3/2031 de 23:00 a 01:30 del martes en La Paz: una atención cada día.
  await logTime(open.id, ana.id, "2031-03-03T23:00", "2031-03-04T01:30");
  await logTime(f.ticket.id, bruno.id, "2031-03-03T10:00", "2031-03-03T11:00");
  // El miércoles Ana trabaja un ticket de otra área, que la coordinadora no ve.
  await logTime(
    elsewhere.ticket.id,
    ana.id,
    "2031-03-05T10:00",
    "2031-03-05T10:30",
  );
  return { f, open, ana, bruno, coordinator: f.coordinator };
}

describe("calendario de la semana", () => {
  it("el coordinador ve a los ingenieros de su área con sus tickets por día y su trabajo abierto", async () => {
    const { f, open, ana, bruno, coordinator } = await setup();
    const load = await getWeeklyLoad(
      coordinator,
      { week: WEEK, areaId: null },
      clock,
    );
    expect(load).toMatchObject({
      weekStart: "2031-03-03",
      previousWeek: "2031-02-24",
      nextWeek: "2031-03-10",
    });
    expect(load.rows.map((r) => r.userId)).toEqual([ana.id, bruno.id]);
    const [anaRow, brunoRow] = load.rows;
    expect(anaRow?.days.slice(0, 3).map((d) => d.minutes)).toEqual([
      60, 90, 30,
    ]);
    expect(anaRow?.days[0]?.tickets).toEqual([
      {
        key: open.id,
        ticket: { id: open.id, number: open.number, title: open.title },
      },
    ]);
    expect(anaRow?.days[2]?.tickets).toEqual([
      { key: expect.any(String), ticket: null },
    ]);
    expect(anaRow).toMatchObject({ weekMinutes: 180, openOwnedTickets: 1 });
    expect(brunoRow?.days[0]?.tickets[0]?.ticket?.id).toBe(f.ticket.id);
    expect(brunoRow).toMatchObject({ weekMinutes: 60, openSubtasks: 1 });
  });

  it("el ingeniero se ve solo a sí mismo", async () => {
    const { ana } = await setup();
    const load = await getWeeklyLoad(ana, { week: WEEK, areaId: null }, clock);
    expect(load.rows.map((r) => r.userId)).toEqual([ana.id]);
  });
});

describe("atenciones", () => {
  it("del ingeniero: una por ticket y día, y fuera del alcance no hay", async () => {
    const { f, ana, bruno, coordinator } = await setup();
    const activity = await getEngineerActivity(coordinator, ana.id, clock);
    const days = activity?.weeks.flat().filter((d) => d.attentions > 0);
    expect(days?.map((d) => [d.date, d.attentions, d.minutes])).toEqual([
      ["2031-03-03", 1, 60],
      ["2031-03-04", 1, 90],
      ["2031-03-05", 1, 30],
    ]);
    // POR QUÉ: el ticket de otra área cuenta como atención pero no nombra a su cliente.
    expect(activity).toMatchObject({
      totalAttentions: 3,
      topCustomers: [{ key: f.customer.id, count: 2 }],
    });
    expect(await getEngineerActivity(ana, bruno.id, clock)).toBeNull();
  });

  it("del equipo: suma las de los ingenieros del alcance", async () => {
    const { f, ana, coordinator } = await setup();
    const team = await getTeamActivity(coordinator, f.area.id, clock);
    expect(team).toMatchObject({
      engineers: 2,
      totalAttentions: 4,
      busiestDay: { date: "2031-03-03", attentions: 2, minutes: 120 },
      topCustomers: [{ key: f.customer.id, count: 3 }],
    });
    const own = await getTeamActivity(ana, null, clock);
    expect(own).toMatchObject({ engineers: 1, totalAttentions: 3 });
  });
});
