// src/server/tickets/incidents/replicate-incident-comment.ts
// Replica un texto del incidente mayor como comentario público de quien lo publica en cada ticket enlazado abierto,
// por la misma vía que un comentario a mano: cuenta como primera respuesta del encargado y recalcula el SLA (§2.7).
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { addTicketComment } from "../add-ticket-comment";

export type Replication = {
  // Números de los tickets donde quedó el comentario y de los que el actor no puede comentar.
  commented: number[];
  notAllowed: number[];
  // Empresas de los tickets comentados: a sus cuentas del portal se les avisa.
  customerIds: string[];
};

export async function replicateIncidentComment(
  tx: Tx,
  user: SessionUser,
  incidentId: string,
  body: string,
  now: Date,
): Promise<Replication> {
  const tickets = await tx.ticket.findMany({
    where: {
      majorIncidentId: incidentId,
      status: { notIn: ["CERRADO", "CANCELADO"] },
    },
    orderBy: { number: "asc" },
    select: { id: true, number: true, customerId: true },
  });
  const result: Replication = {
    commented: [],
    notAllowed: [],
    customerIds: [],
  };
  for (const ticket of tickets) {
    const comment = await addTicketComment(
      tx,
      user,
      { ticketId: ticket.id, body, isPublic: true },
      now,
    );
    // POR QUÉ: un ticket enlazado por su encargado de otra área puede quedar fuera del alcance de quien publica;
    // se informa en vez de revertir la publicación para los demás.
    if (!comment.ok) {
      result.notAllowed.push(ticket.number);
      continue;
    }
    result.commented.push(ticket.number);
    result.customerIds.push(ticket.customerId);
  }
  result.customerIds = [...new Set(result.customerIds)];
  return result;
}
