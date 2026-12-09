// tests/integration/conformity-overdue.int.test.ts
// Job tickets.conformity-overdue con reloj fijo (AGENTS.md §2.11, §7, decisión 2026-12-09): un ticket resuelto sin
// respuesta del cliente en el plazo pasa a SIN_RESPUESTA y avisa una vez a quienes cierran; nunca lo cierra; antes
// del plazo no cambia; no corre en feriado nacional y una respuesta tardía sigue valiendo.
import { afterAll, describe, expect, it } from "vitest";
import type { SessionUser } from "@/server/authz/roles";
import { answerConformityRecord } from "@/server/tickets/answer-conformity-record";
import { applyStatusChange } from "@/server/tickets/apply-status-change";
import { flagUnansweredConformity } from "@/server/tickets/flag-unanswered-conformity";
import { createTestPrisma } from "./test-db";
import {
  createPortalAccount,
  createTicketFixture,
  lp,
} from "./ticket-fixtures";

const db = createTestPrisma();
afterAll(() => db.$disconnect());
// Jueves 17/12/2026 08:00 en La Paz.
const NOW = lp("2026-12-17T08:00");
const clock = { now: () => NOW };

async function resolvedOn(local: string) {
  const f = await createTicketFixture(db, []);
  const accountId = await createPortalAccount(db, f.customer.id);
  await db.$transaction((tx) =>
    applyStatusChange(tx, {
      ticketId: f.ticket.id,
      from: "EN_PROGRESO",
      to: "RESUELTO",
      actorId: f.userId,
      now: lp(local),
    }),
  );
  return { ...f, accountId };
}

const ticketState = (id: string) =>
  db.ticket.findUniqueOrThrow({
    where: { id },
    select: { status: true, conformity: true },
  });

const readyNotices = (userId: string) =>
  db.inboxItem.findMany({
    where: { userId, eventType: "TICKET_LISTO_PARA_CERRAR" },
  });

describe("flagUnansweredConformity", () => {
  it("vencido el plazo lo deja listo para cerrar, avisa una vez y no lo cierra", async () => {
    const f = await resolvedOn("2026-12-07T10:00");
    await flagUnansweredConformity(db, clock);
    expect(await ticketState(f.ticket.id)).toEqual({
      status: "RESUELTO",
      conformity: "SIN_RESPUESTA",
    });
    const [notice, ...rest] = await readyNotices(f.coordinator.id);
    expect(rest).toHaveLength(0);
    expect(notice.title).toContain(`#${f.ticket.number}`);
    expect(notice.link).toContain("conformidad=listo");
    await flagUnansweredConformity(db, clock);
    expect(await readyNotices(f.coordinator.id)).toHaveLength(1);
  });

  it("dentro del plazo sigue esperando al cliente", async () => {
    const f = await resolvedOn("2026-12-16T10:00");
    await flagUnansweredConformity(db, clock);
    expect((await ticketState(f.ticket.id)).conformity).toBe("PENDIENTE");
    expect(await readyNotices(f.coordinator.id)).toHaveLength(0);
  });

  it("una respuesta tardía con el ticket resuelto sigue valiendo", async () => {
    const f = await resolvedOn("2026-12-07T10:00");
    await flagUnansweredConformity(db, clock);
    const client: SessionUser = {
      id: f.accountId,
      name: "Soporte ACME",
      email: `${f.accountId}@acme.test`,
      image: null,
      roles: [{ code: "CLIENTE", areaId: null }],
      customer: {
        customerId: f.customer.id,
        seesBags: false,
        requestsWork: false,
        comments: false,
      },
    };
    const result = await db.$transaction((tx) =>
      answerConformityRecord(
        tx,
        client,
        { ticketId: f.ticket.id, isSatisfied: true, rating: 5 },
        NOW,
      ),
    );
    expect(result.ok).toBe(true);
    expect((await ticketState(f.ticket.id)).conformity).toBe("CONFORME");
  });

  it("no corre en feriado nacional", async () => {
    const date = new Date("2031-03-04T00:00:00Z");
    const existing = await db.holiday.findFirst({
      where: { date, cityId: null },
    });
    if (!existing)
      await db.holiday.create({
        data: { date, name: "Carnaval de prueba", cityId: null },
      });
    const result = await flagUnansweredConformity(db, {
      now: () => lp("2031-03-04T08:00"),
    });
    expect(result).toEqual({ flagged: 0, notified: 0, skipped: "FERIADO" });
  });
});
