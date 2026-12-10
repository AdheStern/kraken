// src/features/tickets/queries/list-linkable-tickets.ts
// Tickets que el usuario puede enlazar a un incidente mayor: los que ve y gestiona, abiertos y sin otro incidente
// (AGENTS.md §2.6, regla 7).
import { canLinkTicketToIncident } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import type { LinkableTicket } from "../incident-types";

const LIMIT = 300;

export async function listLinkableTickets(
  user: SessionUser,
): Promise<LinkableTicket[]> {
  const tickets = await prisma.ticket.findMany({
    where: {
      AND: [
        scopeTicketQuery(user),
        {
          majorIncidentId: null,
          status: { notIn: ["RESUELTO", "CERRADO", "CANCELADO"] },
        },
      ],
    },
    orderBy: { number: "desc" },
    take: LIMIT,
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      ownerId: true,
      customerId: true,
      customer: { select: { name: true } },
      areas: { select: { areaId: true } },
    },
  });
  return tickets
    .filter((t) =>
      canLinkTicketToIncident(user, {
        areaIds: t.areas.map((a) => a.areaId),
        ownerId: t.ownerId,
        customerId: t.customerId,
        subtaskAssigneeIds: [],
        status: t.status,
      }),
    )
    .map((t) => ({
      id: t.id,
      label: `#${t.number} · ${t.title}`,
      hint: t.customer.name,
    }));
}
