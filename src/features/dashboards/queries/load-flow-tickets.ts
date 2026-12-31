// src/features/dashboards/queries/load-flow-tickets.ts
// Tickets que entraron, recibieron su primera respuesta o se resolvieron en el periodo, para el flujo de tickets
// del tablero operativo (AGENTS.md §6). El alcance llega ya armado con scopeTicketQuery (regla 7).
import type { FlowTicket } from "@/domain/dashboards/ticket-flow";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";

export async function loadFlowTickets(
  scoped: Prisma.TicketWhereInput,
  inPeriod: { gte: Date; lt: Date },
): Promise<FlowTicket[]> {
  const rows = await prisma.ticket.findMany({
    where: {
      AND: [
        scoped,
        {
          OR: [
            { createdAt: inPeriod },
            { firstResponseAt: inPeriod },
            { resolvedAt: inPeriod },
          ],
        },
      ],
    },
    select: {
      status: true,
      createdAt: true,
      firstResponseAt: true,
      isHistorical: true,
      scheduledFor: true,
      resolvedAt: true,
      customer: { select: { id: true, name: true } },
    },
  });
  return rows.map((t) => ({
    customerId: t.customer.id,
    customerName: t.customer.name,
    status: t.status,
    createdAt: t.createdAt,
    firstResponseAt: t.firstResponseAt,
    isHistorical: t.isHistorical,
    scheduledFor: t.scheduledFor,
    resolvedAt: t.resolvedAt,
  }));
}
