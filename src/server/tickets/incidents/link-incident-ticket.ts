// src/server/tickets/incidents/link-incident-ticket.ts
// Enlaza un ticket a un incidente mayor activo o lo quita: un ticket es parte de a lo sumo un incidente (AGENTS.md
// §2.6, decisión 2026-12-10).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import {
  canLinkTicketToIncident,
  canManageMajorIncident,
  scopeMajorIncidentQuery,
} from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { canManageTicket } from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";
import { loadTicketAccess } from "../load-ticket-access";
import { lockTicket } from "../lock-ticket";
import { type LockedIncident, lockIncident } from "./lock-incident";

type Link = { incidentId: string; ticketId: string };
type Linked = { ticketNumber: number; incidentNumber: number };

export async function linkIncidentTicket(
  tx: Tx,
  user: SessionUser,
  { incidentId, ticketId }: Link,
): Promise<ActionResult<Linked>> {
  const incident = await loadActiveIncident(tx, user, incidentId);
  if (!incident.ok) return incident;
  const ticket = await lockTicket(tx, ticketId);
  const access = await loadTicketAccess(tx, ticketId);
  if (!ticket || !access)
    return actionError("NOT_FOUND", "El ticket ya no existe.");
  if (ticket.status === "CERRADO" || ticket.status === "CANCELADO")
    return actionError(
      "INVALID_STATE",
      "Un ticket cerrado o cancelado no se enlaza a un incidente.",
    );
  if (!canLinkTicketToIncident(user, { ...access, status: ticket.status }))
    return actionError(
      "FORBIDDEN",
      "Solo el encargado, el coordinador o el gerente del área del ticket lo enlazan.",
    );
  const current = await currentIncident(tx, ticketId);
  if (current && current.id !== incidentId)
    return actionError(
      "VALIDATION",
      `El ticket #${ticket.number} ya es parte del incidente #${current.number}. Quítalo de allí primero.`,
    );
  await tx.ticket.update({
    where: { id: ticketId },
    data: { majorIncidentId: incidentId },
  });
  return actionOk({
    ticketNumber: ticket.number,
    incidentNumber: incident.data.number,
  });
}

// REGLA: lo quita quien gestiona el ticket o quien gestiona el incidente, para limpiar un enlace equivocado (§2.9).
export async function unlinkIncidentTicket(
  tx: Tx,
  user: SessionUser,
  { incidentId, ticketId }: Link,
): Promise<ActionResult<Linked>> {
  const incident = await loadActiveIncident(tx, user, incidentId);
  if (!incident.ok) return incident;
  const ticket = await lockTicket(tx, ticketId);
  const access = await loadTicketAccess(tx, ticketId);
  const current = await currentIncident(tx, ticketId);
  if (!ticket || !access || current?.id !== incidentId)
    return actionError("NOT_FOUND", "El ticket ya no es parte del incidente.");
  if (
    !canManageTicket(user, access) &&
    !canManageMajorIncident(user, incident.data)
  )
    return actionError(
      "FORBIDDEN",
      "Solo quien gestiona el ticket o el incidente lo quita.",
    );
  await tx.ticket.update({
    where: { id: ticketId },
    data: { majorIncidentId: null },
  });
  return actionOk({
    ticketNumber: ticket.number,
    incidentNumber: incident.data.number,
  });
}

async function loadActiveIncident(
  tx: Tx,
  user: SessionUser,
  incidentId: string,
): Promise<ActionResult<LockedIncident>> {
  const incident = await lockIncident(tx, incidentId);
  const visible =
    incident &&
    (await tx.majorIncident.count({
      where: { AND: [{ id: incidentId }, scopeMajorIncidentQuery(user)] },
    })) > 0;
  if (!incident || !visible)
    return actionError("NOT_FOUND", "El incidente ya no existe.");
  if (incident.status !== "ACTIVO")
    return actionError(
      "INVALID_STATE",
      "El incidente ya está resuelto; no admite cambios.",
    );
  return actionOk(incident);
}

function currentIncident(tx: Tx, ticketId: string) {
  return tx.majorIncident.findFirst({
    where: { tickets: { some: { id: ticketId } } },
    select: { id: true, number: true },
  });
}
