// src/server/tickets/notify-owner-assigned.ts
// Avisa a la persona que recibe un ticket o una subtarea, en la transacción de la asignación, y para cuándo está
// programado el ticket, si lo está (§2.6, ADR-08).
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { formatSchedule } from "./notify-ticket-schedule";

export async function notifyOwnerAssigned(
  tx: Tx,
  ticket: { id: string; code: string },
  what: string,
  assigneeId: string,
  actor: SessionUser,
): Promise<void> {
  if (assigneeId === actor.id) return;
  const { scheduledFor } = await tx.ticket.findUniqueOrThrow({
    where: { id: ticket.id },
    select: { scheduledFor: true },
  });
  const when = scheduledFor
    ? ` Programado para el ${formatSchedule(scheduledFor)}.`
    : "";
  await notify(tx, {
    event: "TICKET_ASIGNADO",
    userIds: [assigneeId],
    title: `Ticket ${ticket.code}: ${actor.name} te asignó trabajo`,
    body: `«${what}».${when} Ábrelo para ver el detalle y registrar tu tiempo.`,
    link: `/tickets/${ticket.id}`,
  });
}
