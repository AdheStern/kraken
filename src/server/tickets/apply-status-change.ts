// src/server/tickets/apply-status-change.ts
// Cambia el estado de un ticket registrando su evento en el historial inmutable, del que se recalcula el
// SLA (AGENTS.md §2.7, §8), recalcula ese SLA, abre o cierra el ciclo de conformidad (§2.11) y avisa a quien lo
// pidió (§2.6). Único punto que escribe ticket.estado.
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import type { Tx } from "@/server/db";
import { refreshTicketSla } from "@/server/sla/refresh-ticket-sla";
import { conformityOnStatus } from "./conformity-on-status";
import { notifyCustomerResolved } from "./notify-customer-resolved";
import { notifyTicketRequester } from "./notify-ticket-requester";

type StatusChange = {
  ticketId: string;
  from: TicketStatus | null;
  to: TicketStatus;
  actorId: string;
  now: Date;
};

export async function applyStatusChange(
  tx: Tx,
  { ticketId, from, to, actorId, now }: StatusChange,
): Promise<void> {
  await tx.ticketStatusEvent.create({
    data: {
      ticketId,
      fromStatus: from,
      toStatus: to,
      actorId,
      occurredAt: now,
    },
  });
  const conformity = await conformityOnStatus(tx, ticketId, to);
  await tx.ticket.update({
    where: { id: ticketId },
    data: {
      status: to,
      ...conformity,
      ...(to === "RESUELTO" && { resolvedAt: now }),
      ...(to === "CERRADO" && { closedAt: now }),
      ...(from === "CERRADO" && { closedAt: null }),
    },
  });
  // REGLA: primera respuesta = primer paso a EN_PROGRESO o primer comentario público del encargado (§2.7).
  if (to === "EN_PROGRESO")
    await tx.ticket.updateMany({
      where: { id: ticketId, firstResponseAt: null },
      data: { firstResponseAt: now },
    });
  // REGLA: el SLA se recalcula en la misma transacción de cada cambio de estado (§2.7).
  await refreshTicketSla(tx, ticketId, now);
  await notifyTicketRequester(tx, { ticketId, from, to, actorId });
  if (conformity.conformity === "PENDIENTE")
    await notifyCustomerResolved(tx, { ticketId, actorId, now });
}
