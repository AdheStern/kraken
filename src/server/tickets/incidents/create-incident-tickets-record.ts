// src/server/tickets/incidents/create-incident-tickets-record.ts
// Crea un ticket por cada cliente afectado con el título, la descripción pública, las áreas y la prioridad del
// incidente, por el alta de siempre, y los enlaza; todo o nada (AGENTS.md §2.6, decisión 2026-12-10).
import { type ActionResult, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { createTicketRecord } from "../create-ticket-record";
import { IncidentRollbackError } from "./incident-rollback-error";
import { lockManagedIncident } from "./lock-incident";

type NewIncidentTickets = {
  incidentId: string;
  customerIds: string[];
  cityId: string;
  slaModality: "H8X5" | "H24X7";
  ownerId: string | null;
};

export type CreatedTicket = {
  ticketId: string;
  number: number;
  customerId: string;
};

export async function createIncidentTicketsRecord(
  tx: Tx,
  user: SessionUser,
  input: NewIncidentTickets,
  now: Date,
): Promise<ActionResult<CreatedTicket[]>> {
  const incident = await lockManagedIncident(tx, user, input.incidentId);
  if (!incident.ok) return incident;
  const customers = await tx.customer.findMany({
    where: { id: { in: input.customerIds } },
    select: { id: true, name: true },
  });
  const nameOf = new Map(customers.map((c) => [c.id, c.name]));
  const created: CreatedTicket[] = [];
  for (const customerId of new Set(input.customerIds)) {
    const ticket = await createTicketRecord(
      tx,
      user,
      {
        kind: "SOPORTE",
        customerId,
        cityId: input.cityId,
        areaIds: incident.data.areaIds,
        projectId: null,
        bagId: null,
        priority: incident.data.priority,
        slaModality: input.slaModality,
        title: incident.data.title,
        description: incident.data.publicDescription,
        ownerId: input.ownerId,
      },
      now,
    );
    // POR QUÉ: un cliente inválido a mitad del lote revierte los tickets ya creados (todo o nada).
    if (!ticket.ok)
      throw new IncidentRollbackError(
        ticket.error.code,
        `${nameOf.get(customerId) ?? "Un cliente"}: ${ticket.error.message}`,
      );
    await tx.ticket.update({
      where: { id: ticket.data.ticketId },
      data: { majorIncidentId: input.incidentId },
    });
    created.push({ ...ticket.data, customerId });
  }
  return actionOk(created);
}
