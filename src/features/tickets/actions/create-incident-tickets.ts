// src/features/tickets/actions/create-incident-tickets.ts
// Crea un ticket por cada cliente afectado por un incidente mayor y los enlaza, en una sola transacción (AGENTS.md
// §2.6 «Incidente mayor», §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import {
  type CreatedTicket,
  createIncidentTicketsRecord,
} from "@/server/tickets/incidents/create-incident-tickets-record";
import {
  type CreateIncidentTicketsInput,
  createIncidentTicketsSchema,
} from "../schemas/major-incident-schemas";

export async function createIncidentTickets(
  input: CreateIncidentTicketsInput,
): Promise<ActionResult<CreatedTicket[]>> {
  const parsed = createIncidentTicketsSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("createIncidentTickets", async (tx, user) => {
    const result = await createIncidentTicketsRecord(
      tx,
      user,
      parsed.data,
      new Date(),
    );
    if (!result.ok) return result;
    for (const ticket of result.data)
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.ticket",
        entityId: ticket.ticketId,
        action: "CREAR",
        after: {
          incidentId: parsed.data.incidentId,
          customerId: ticket.customerId,
          cityId: parsed.data.cityId,
          ownerId: parsed.data.ownerId,
        },
      });
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.incidente_mayor",
      entityId: parsed.data.incidentId,
      action: "CREAR_TICKETS",
      after: { ...parsed.data, tickets: result.data.map((t) => t.number) },
    });
    return result;
  });
}
