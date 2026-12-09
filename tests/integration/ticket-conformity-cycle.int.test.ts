// tests/integration/ticket-conformity-cycle.int.test.ts
// Ciclo de la conformidad (AGENTS.md §2.11, decisión 2026-12-09): cada paso a RESUELTO abre la caché en PENDIENTE
// solo si la empresa tiene una cuenta del portal activa y el ticket no es histórico, y le avisa; el cierre la
// conserva y volver a EN_PROGRESO la limpia. Tras el cierre el cliente responde dentro del plazo y un «no conforme»
// no reabre: avisa a quienes cierran.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import type { SessionUser } from "@/server/authz/roles";
import { answerConformityRecord } from "@/server/tickets/answer-conformity-record";
import { applyStatusChange } from "@/server/tickets/apply-status-change";
import { createTestPrisma } from "./test-db";
import { createTicketFixture } from "./ticket-fixtures";

const db = createTestPrisma();
afterAll(() => db.$disconnect());
const NOW = new Date("2026-12-09T15:00:00Z");

async function portalAccount(customerId: string, isActive = true) {
  const id = randomUUID();
  await db.user.create({
    data: { id, name: "Soporte ACME", email: `${id}@acme.test` },
  });
  await db.userProfile.create({ data: { userId: id, customerId, isActive } });
  const role = await db.role.upsert({
    where: { code: "CLIENTE" },
    create: { code: "CLIENTE", name: "Cliente (portal)" },
    update: {},
  });
  await db.userRole.create({
    data: { userId: id, roleId: role.id, source: "MANUAL" },
  });
  return id;
}

const move = (
  ticketId: string,
  actorId: string,
  from: TicketStatus,
  to: TicketStatus,
) =>
  db.$transaction((tx) =>
    applyStatusChange(tx, { ticketId, from, to, actorId, now: NOW }),
  );

const session = (id: string, customerId: string): SessionUser => ({
  id,
  name: "Soporte ACME",
  email: `${id}@acme.test`,
  image: null,
  roles: [{ code: "CLIENTE", areaId: null }],
  customer: {
    customerId,
    seesBags: false,
    requestsWork: false,
    comments: false,
  },
});

const answer = (
  user: SessionUser,
  input: Parameters<typeof answerConformityRecord>[2],
  now = NOW,
) => db.$transaction((tx) => answerConformityRecord(tx, user, input, now));

const conformityOf = async (ticketId: string) =>
  (
    await db.ticket.findUniqueOrThrow({
      where: { id: ticketId },
      select: { conformity: true },
    })
  ).conformity;

describe("ciclo de la conformidad", () => {
  it("con cuenta del portal: RESUELTO abre PENDIENTE, el cierre lo conserva y reabrir lo limpia", async () => {
    const f = await createTicketFixture(db, []);
    await portalAccount(f.customer.id);
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    expect(await conformityOf(f.ticket.id)).toBe("PENDIENTE");
    await move(f.ticket.id, f.userId, "RESUELTO", "CERRADO");
    expect(await conformityOf(f.ticket.id)).toBe("PENDIENTE");
    await move(f.ticket.id, f.userId, "CERRADO", "EN_PROGRESO");
    expect(await conformityOf(f.ticket.id)).toBeNull();
  });

  it("sin cuenta activa o con un ticket histórico no hay ciclo", async () => {
    const f = await createTicketFixture(db, []);
    await portalAccount(f.customer.id, false);
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    expect(await conformityOf(f.ticket.id)).toBeNull();
    const h = await createTicketFixture(db, []);
    await portalAccount(h.customer.id);
    await db.ticket.update({
      where: { id: h.ticket.id },
      data: { isHistorical: true },
    });
    await move(h.ticket.id, h.userId, "EN_PROGRESO", "RESUELTO");
    expect(await conformityOf(h.ticket.id)).toBeNull();
  });

  it("responder conforme deja la caché en CONFORME", async () => {
    const f = await createTicketFixture(db, []);
    const accountId = await portalAccount(f.customer.id);
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    const result = await answer(session(accountId, f.customer.id), {
      ticketId: f.ticket.id,
      isSatisfied: true,
      rating: 5,
    });
    expect(result.ok).toBe(true);
    expect(await conformityOf(f.ticket.id)).toBe("CONFORME");
  });
});

describe("aviso al resolver", () => {
  it("pide la conformidad a las cuentas del portal con el enlace al ticket", async () => {
    const f = await createTicketFixture(db, []);
    const accountId = await portalAccount(f.customer.id);
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    const notice = await db.inboxItem.findFirstOrThrow({
      where: { userId: accountId, eventType: "TICKET_RESUELTO_CLIENTE" },
    });
    expect(notice.title).toContain(`#${f.ticket.number}`);
    expect(notice.link).toBe(`/cliente/tickets/${f.ticket.id}`);
    expect(notice.body).toMatch(/antes del \d{2}\/\d{2}\/\d{4}/);
  });

  it("con un ticket de su solicitud no duplica el aviso de estado", async () => {
    const f = await createTicketFixture(db, []);
    const accountId = await portalAccount(f.customer.id);
    await db.ticketRequest.create({
      data: {
        requesterId: accountId,
        areaId: f.area.id,
        customerId: f.customer.id,
        title: "VPN",
        description: "No conecta",
        status: "ATENDIDA",
        ticketId: f.ticket.id,
      },
    });
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    const events = await db.inboxItem.findMany({
      where: { userId: accountId },
      select: { eventType: true },
    });
    expect(events.map((e) => e.eventType)).toEqual(["TICKET_RESUELTO_CLIENTE"]);
  });
});

describe("conformidad tras el cierre", () => {
  async function closedTicket() {
    const f = await createTicketFixture(db, []);
    const accountId = await portalAccount(f.customer.id);
    await move(f.ticket.id, f.userId, "EN_PROGRESO", "RESUELTO");
    await move(f.ticket.id, f.userId, "RESUELTO", "CERRADO");
    return { ...f, client: session(accountId, f.customer.id) };
  }

  it("dentro del plazo califica y el ticket sigue cerrado", async () => {
    const f = await closedTicket();
    const result = await answer(f.client, {
      ticketId: f.ticket.id,
      isSatisfied: true,
      rating: 4,
    });
    expect(result).toMatchObject({ ok: true, data: { status: "CERRADO" } });
    expect(await conformityOf(f.ticket.id)).toBe("CONFORME");
  });

  it("fuera del plazo ya no responde", async () => {
    const f = await closedTicket();
    const late = new Date(NOW.getTime() + 30 * 86_400_000);
    const result = await answer(
      f.client,
      { ticketId: f.ticket.id, isSatisfied: true, rating: 4 },
      late,
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_STATE" },
    });
  });

  it("no conforme deja su motivo, no reabre y avisa a quienes cierran", async () => {
    const f = await closedTicket();
    const result = await answer(f.client, {
      ticketId: f.ticket.id,
      isSatisfied: false,
      comment: "La impresora sigue fallando",
    });
    expect(result).toMatchObject({ ok: true, data: { status: "CERRADO" } });
    const ticket = await db.ticket.findUniqueOrThrow({
      where: { id: f.ticket.id },
      include: { comments: true },
    });
    expect(ticket.status).toBe("CERRADO");
    expect(ticket.conformity).toBe("NO_CONFORME");
    expect(ticket.comments).toMatchObject([{ isPublic: true }]);
    const notice = await db.inboxItem.findFirstOrThrow({
      where: { userId: f.coordinator.id, eventType: "TICKET_CONFORMIDAD" },
    });
    expect(notice.title).toContain("ticket cerrado");
  });
});
