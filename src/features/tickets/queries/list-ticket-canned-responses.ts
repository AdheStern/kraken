// src/features/tickets/queries/list-ticket-canned-responses.ts
// Respuestas predefinidas que se ofrecen al comentar un ticket, ya con sus variables reemplazadas: el navegador
// recibe solo el texto final (AGENTS.md §2.6, decisión 2026-12-10). Sin permiso o fuera de alcance, lista vacía.
import { fillCannedResponse } from "@/domain/tickets/fill-canned-response";
import {
  canUseCannedResponses,
  scopeTicketCannedResponseQuery,
} from "@/server/authz/canned-response-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import { STATUS_LABELS } from "../ticket-labels";

export type CannedResponseOption = {
  id: string;
  name: string;
  areaCode: string;
  text: string;
  isPublic: boolean;
};

// POR QUÉ: sin encargado la frase sigue leyéndose bien para el cliente.
const NO_OWNER = "por asignar";

export async function listTicketCannedResponses(
  user: SessionUser,
  ticketId: string,
): Promise<CannedResponseOption[]> {
  const ticket = await prisma.ticket.findFirst({
    where: { AND: [{ id: ticketId }, scopeTicketQuery(user)] },
    select: {
      number: true,
      title: true,
      status: true,
      ownerId: true,
      customer: { select: { name: true } },
      owner: { select: { user: { select: { name: true } } } },
      areas: { select: { areaId: true } },
      subtasks: { select: { assigneeId: true } },
    },
  });
  if (!ticket) return [];
  const access = {
    areaIds: ticket.areas.map((a) => a.areaId),
    ownerId: ticket.ownerId,
    subtaskAssigneeIds: ticket.subtasks.flatMap((s) =>
      s.assigneeId ? [s.assigneeId] : [],
    ),
  };
  if (!canUseCannedResponses(user, access)) return [];
  const responses = await prisma.cannedResponse.findMany({
    where: scopeTicketCannedResponseQuery(access),
    orderBy: [{ area: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      body: true,
      isPublic: true,
      area: { select: { code: true } },
    },
  });
  const values = {
    numero: `#${ticket.number}`,
    titulo: ticket.title,
    cliente: ticket.customer.name,
    encargado: ticket.owner?.user.name ?? NO_OWNER,
    estado: STATUS_LABELS[ticket.status],
  };
  return responses.map((r) => ({
    id: r.id,
    name: r.name,
    areaCode: r.area.code,
    text: fillCannedResponse(r.body, values),
    isPublic: r.isPublic,
  }));
}
