// src/server/authz/canned-response-permissions.ts
// Respuestas predefinidas (AGENTS.md §2.6, §2.9; decisión 2026-12-10): las gestionan quienes gestionan las
// plantillas de ticket y las usa quien comenta el ticket por dentro; nunca la cuenta de un cliente.
import type { Prisma } from "@/generated/prisma/client";
import { isCustomerAccount, type SessionUser } from "./roles";
import { canCommentTicket, type TicketAccess } from "./ticket-permissions";
import {
  canManageTicketTemplates,
  templateAreasManagedBy,
} from "./ticket-template-permissions";

export const canManageCannedResponses = canManageTicketTemplates;

// REGLA: las usa quien trabaja o gestiona el ticket (§2.9); el portal nunca (§2.11).
export function canUseCannedResponses(
  user: SessionUser,
  ticket: TicketAccess,
): boolean {
  if (isCustomerAccount(user)) return false;
  return canCommentTicket(user, ticket);
}

// REGLA: el listado de Administración pasa por este filtro (regla 7).
export function scopeCannedResponseQuery(
  user: SessionUser,
): Prisma.CannedResponseWhereInput {
  const managed = templateAreasManagedBy(user);
  return managed === null ? {} : { areaId: { in: managed } };
}

// REGLA: en el ticket se ofrecen solo las activas de sus áreas; exige canUseCannedResponses antes (regla 7).
export function scopeTicketCannedResponseQuery(ticket: {
  areaIds: readonly string[];
}): Prisma.CannedResponseWhereInput {
  return { isActive: true, areaId: { in: [...ticket.areaIds] } };
}
