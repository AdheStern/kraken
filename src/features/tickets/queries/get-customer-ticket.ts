// src/features/tickets/queries/get-customer-ticket.ts
// Un ticket de la empresa de una cuenta del portal: datos, SLA, comentarios públicos y horas descontadas
// (AGENTS.md §2.11). Fuera de su empresa devuelve null.
import { z } from "zod";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { selectFileStore } from "@/server/files/select-file-store";
import { loadConformityWindow } from "@/server/tickets/load-conformity-window";
import type { CustomerTicketDetail } from "../customer-portal-types";
import {
  CUSTOMER_TICKET_SELECT,
  toCustomerTicketRow,
} from "./list-customer-tickets";

export async function getCustomerTicket(
  user: SessionUser,
  ticketId: string,
): Promise<CustomerTicketDetail | null> {
  // TRAMPA: un id que no es uuid (un enlace mal copiado) haría fallar la consulta en vez de dar 404.
  if (!z.uuid().safeParse(ticketId).success) return null;
  const ticket = await prisma.ticket.findFirst({
    where: { AND: [scopeCustomerTicketQuery(user), { id: ticketId }] },
    select: {
      ...CUSTOMER_TICKET_SELECT,
      description: true,
      resolvedAt: true,
      cityId: true,
      conformity: true,
      slaMeasurements: { select: { kind: true, status: true } },
      // REGLA: el cliente nunca ve los comentarios internos (§2.11).
      comments: {
        where: { isPublic: true },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          body: true,
          createdAt: true,
          author: { select: { user: { select: { name: true } } } },
        },
      },
      // REGLA: el cliente nunca ve los adjuntos internos (§2.11).
      attachments: {
        where: { isPublic: true },
        orderBy: { createdAt: "asc" },
        select: { id: true, fileName: true, sizeBytes: true, createdAt: true },
      },
      statusEvents: {
        where: { toStatus: "RESUELTO" },
        orderBy: { occurredAt: "desc" },
        take: 1,
        select: { conformity: { select: { isSatisfied: true, rating: true } } },
      },
    },
  });
  if (!ticket) return null;
  const window = await loadConformityWindow(prisma, ticket, systemClock.now());
  const answer = ticket.statusEvents[0]?.conformity ?? null;
  return {
    ...toCustomerTicketRow(ticket),
    description: ticket.description,
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
    sla: ticket.slaMeasurements,
    comments: ticket.comments.map((c) => ({
      id: c.id,
      authorName: c.author.user.name,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
    })),
    attachments: ticket.attachments.map((a) => ({
      ...a,
      createdAt: a.createdAt.toISOString(),
    })),
    // REGLA: el ticket ya pasó por el alcance de su empresa; falta su configuración (§2.11).
    canComment:
      user.customer?.comments === true &&
      !["CERRADO", "CANCELADO"].includes(ticket.status),
    filesEnabled: selectFileStore() !== null,
    conformity: {
      canAnswer: window.canAnswer && ticket.statusEvents.length > 0 && !answer,
      deadline: window.deadline,
      isClosed: ticket.status === "CERRADO",
      answer,
    },
  };
}
