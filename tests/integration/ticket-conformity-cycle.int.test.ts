// tests/integration/ticket-conformity-cycle.int.test.ts
// Caché ticket.conformidad (AGENTS.md §2.11, decisión 2026-12-09): cada paso a RESUELTO abre el ciclo en PENDIENTE
// solo si la empresa tiene una cuenta del portal activa y el ticket no es histórico; el cierre la conserva y volver
// a EN_PROGRESO la limpia; responder conforme la deja en CONFORME.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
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
    const result = await db.$transaction((tx) =>
      answerConformityRecord(
        tx,
        {
          id: accountId,
          name: "Soporte ACME",
          email: `${accountId}@acme.test`,
          image: null,
          roles: [{ code: "CLIENTE", areaId: null }],
          customer: {
            customerId: f.customer.id,
            seesBags: false,
            requestsWork: false,
            comments: false,
          },
        },
        { ticketId: f.ticket.id, isSatisfied: true, rating: 5 },
        NOW,
      ),
    );
    expect(result.ok).toBe(true);
    expect(await conformityOf(f.ticket.id)).toBe("CONFORME");
  });
});
