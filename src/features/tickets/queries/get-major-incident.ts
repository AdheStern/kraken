// src/features/tickets/queries/get-major-incident.ts
// Detalle de un incidente mayor: cabecera, tickets enlazados que el usuario ve, actualizaciones y, a quien lo
// gestiona, la vista previa de su resolución (AGENTS.md §2.6, regla 7). null si no lo ve.
import {
  canManageMajorIncident,
  scopeMajorIncidentQuery,
} from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { canManageTicket } from "@/server/authz/ticket-permissions";
import { prisma } from "@/server/db";
import {
  type IncidentTicketState,
  loadIncidentTickets,
  planForUser,
} from "@/server/tickets/incidents/plan-incident-tickets";
import type { IncidentTicketRow, MajorIncidentDetail } from "../incident-types";
import { loadIncidentHeader } from "./load-incident-header";

export async function getMajorIncident(
  user: SessionUser,
  incidentId: string,
): Promise<MajorIncidentDetail | null> {
  const header = await loadIncidentHeader({
    AND: [{ id: incidentId }, scopeMajorIncidentQuery(user)],
  });
  if (!header) return null;
  const canManage =
    header.status === "ACTIVO" && canManageMajorIncident(user, header);
  const states = await loadIncidentTickets(prisma, incidentId);
  const rows = await visibleRows(user, incidentId, states, {
    isActive: header.status === "ACTIVO",
    canManage,
  });
  const plan = planForUser(user, states);
  const numberOf = new Map(states.map((t) => [t.id, t.number]));
  return {
    ...header,
    canManage,
    ticketRows: rows,
    hiddenTickets: states.length - rows.length,
    preview: {
      resolve: plan.resolve.map((r) => numberOf.get(r.ticketId) as number),
      skipped: plan.skipped.map((s) => ({
        number: numberOf.get(s.ticketId) as number,
        reason: s.reason,
      })),
    },
  };
}

// REGLA: los tickets enlazados se listan con el alcance de tickets del usuario (regla 7).
async function visibleRows(
  user: SessionUser,
  incidentId: string,
  states: IncidentTicketState[],
  incident: { isActive: boolean; canManage: boolean },
): Promise<IncidentTicketRow[]> {
  const tickets = await prisma.ticket.findMany({
    where: { AND: [{ majorIncidentId: incidentId }, scopeTicketQuery(user)] },
    orderBy: { number: "asc" },
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      customer: { select: { name: true } },
      owner: { select: { user: { select: { name: true } } } },
    },
  });
  const accessOf = new Map(states.map((t) => [t.id, t.access]));
  return tickets.map((t) => {
    const access = accessOf.get(t.id);
    return {
      id: t.id,
      number: t.number,
      title: t.title,
      status: t.status,
      customerName: t.customer.name,
      ownerName: t.owner?.user.name ?? null,
      // REGLA: lo quita quien gestiona el incidente o el ticket, mientras el incidente siga activo (§2.9).
      canUnlink:
        incident.isActive &&
        (incident.canManage || (!!access && canManageTicket(user, access))),
    };
  });
}
