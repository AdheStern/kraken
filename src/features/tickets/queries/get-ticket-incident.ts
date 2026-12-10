// src/features/tickets/queries/get-ticket-incident.ts
// Incidente mayor del que es parte un ticket, si el usuario lo ve (AGENTS.md §2.6, regla 7); para el aviso del
// detalle del ticket.
import { scopeMajorIncidentQuery } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import type { IncidentStatus } from "../incident-types";

export type TicketIncident = {
  id: string;
  number: number;
  title: string;
  status: IncidentStatus;
};

export function getTicketIncident(
  user: SessionUser,
  ticketId: string,
): Promise<TicketIncident | null> {
  return prisma.majorIncident.findFirst({
    where: {
      AND: [
        { tickets: { some: { id: ticketId } } },
        scopeMajorIncidentQuery(user),
      ],
    },
    select: { id: true, number: true, title: true, status: true },
  });
}
