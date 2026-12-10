// src/server/tickets/incidents/plan-incident-tickets.ts
// Lee los tickets enlazados a un incidente mayor con lo que deciden sus permisos y arma el plan de resolución del
// usuario; lo comparten la vista previa del diálogo y la resolución (AGENTS.md §2.6, §8).
import {
  type IncidentResolutionPlan,
  planIncidentResolution,
} from "@/domain/tickets/plan-incident-resolution";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import type { SessionUser } from "@/server/authz/roles";
import {
  canManageTicket,
  type TicketAccess,
} from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";

export type IncidentTicketState = {
  id: string;
  number: number;
  status: TicketStatus;
  access: TicketAccess;
};

export async function loadIncidentTickets(
  tx: Tx,
  incidentId: string,
): Promise<IncidentTicketState[]> {
  const tickets = await tx.ticket.findMany({
    where: { majorIncidentId: incidentId },
    orderBy: { number: "asc" },
    select: {
      id: true,
      number: true,
      status: true,
      ownerId: true,
      customerId: true,
      areas: { select: { areaId: true } },
      subtasks: {
        where: { assigneeId: { not: null } },
        select: { assigneeId: true },
      },
    },
  });
  return tickets.map((t) => ({
    id: t.id,
    number: t.number,
    status: t.status,
    access: {
      areaIds: t.areas.map((a) => a.areaId),
      ownerId: t.ownerId,
      customerId: t.customerId,
      subtaskAssigneeIds: t.subtasks.flatMap((s) =>
        s.assigneeId ? [s.assigneeId] : [],
      ),
    },
  }));
}

export function planForUser(
  user: SessionUser,
  tickets: readonly IncidentTicketState[],
): IncidentResolutionPlan {
  return planIncidentResolution(
    tickets.map((t) => ({
      id: t.id,
      status: t.status,
      hasOwner: t.access.ownerId !== null,
      canManage: canManageTicket(user, t.access),
    })),
  );
}
