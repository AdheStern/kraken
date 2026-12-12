// tests/integration/internal-customer.int.test.ts
// Cliente interno (decisión 2026-12-12, AGENTS.md §2.6, §2.11): sus tickets cierran sin horas pendientes sin bolsa
// ni aviso, no tiene cuenta del portal y la base admite uno solo.
// TRAMPA: el índice único es de toda la base; todo lo que marca un cliente interno vive en este archivo y lo desmarca.
import { randomUUID } from "node:crypto";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createCustomerAccount } from "@/server/customer-portal/create-customer-account";
import { closeTicketHours } from "@/server/tickets/close-ticket-hours";
import { createTestPrisma, createUserWithRoles } from "./test-db";
import { addTimeEntry, createTicketFixture } from "./ticket-fixtures";

const db = createTestPrisma();
afterAll(() => db.$disconnect());
afterEach(() =>
  db.customer.updateMany({
    where: { isInternal: true },
    data: { isInternal: false },
  }),
);

const NOW = new Date("2026-10-20T15:00:00Z");

describe("cliente interno", () => {
  it("su ticket cierra sin pendiente sin bolsa ni aviso", async () => {
    const f = await createTicketFixture(db, []);
    await db.customer.update({
      where: { id: f.customer.id },
      data: { isInternal: true },
    });
    const manager = await createUserWithRoles(db, "Gerente", [
      { code: "GERENTE_AREA", areaId: f.area.id },
    ]);
    await addTimeEntry(db, f.ticket.id, "2026-10-19T10:00", "2026-10-19T11:00");

    const result = await db.$transaction((tx) =>
      closeTicketHours(tx, f.coordinator, { ticketId: f.ticket.id }, NOW),
    );
    expect(result).toMatchObject({
      ok: true,
      data: { chargedMinutes: 0, pendingMinutes: 0 },
    });
    expect(
      await db.pendingHours.count({ where: { ticketId: f.ticket.id } }),
    ).toBe(0);
    expect(
      await db.inboxItem.count({
        where: { userId: manager.id, eventType: "HORAS_PENDIENTES" },
      }),
    ).toBe(0);
    expect(
      await db.ticket.findUniqueOrThrow({ where: { id: f.ticket.id } }),
    ).toMatchObject({ status: "CERRADO" });
  });

  it("no tiene cuenta del portal", async () => {
    await db.role.upsert({
      where: { code: "CLIENTE" },
      create: { code: "CLIENTE", name: "Cliente (portal)" },
      update: {},
    });
    const dima = await db.customer.create({
      data: { name: `DIMA ${randomUUID()}`, isInternal: true },
    });
    const result = await db.$transaction((tx) =>
      createCustomerAccount(tx, {
        customerId: dima.id,
        name: "DIMA",
        email: `dima-${randomUUID()}@dima.test`,
        password: "contraseña-segura-1",
        seesBags: false,
        requestsWork: false,
        comments: false,
      }),
    );
    expect(result).toEqual({
      conflict: "El cliente interno no puede tener cuenta del portal.",
    });
  });

  it("la base admite un solo cliente interno", async () => {
    await db.customer.create({
      data: { name: `DIMA ${randomUUID()}`, isInternal: true },
    });
    await expect(
      db.customer.create({
        data: { name: `Otra ${randomUUID()}`, isInternal: true },
      }),
    ).rejects.toThrow();
  });
});
