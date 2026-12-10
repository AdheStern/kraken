// src/server/authz/major-incident-permissions.ts
// Incidente mayor (decisión 2026-12-10, AGENTS.md §2.6, §2.9): lo gestionan quienes crean tickets en sus áreas; lo
// ven quienes ven tickets, en sus áreas; enlaza un ticket quien lo gestiona. Nunca la cuenta de un cliente (§2.11).
import type { Prisma } from "@/generated/prisma/client";
import {
  isCustomerAccount,
  memberAreaIds,
  type SessionUser,
  seesEverything,
} from "./roles";
import { scopeTicketQuery } from "./scope-ticket-query";
import {
  canCloseTicket,
  canCreateAnyTicket,
  canManageTicket,
  canSeeTickets,
  type TicketAccess,
} from "./ticket-permissions";

const NOTHING: Prisma.MajorIncidentWhereInput = { id: { in: [] } };

export function canSeeMajorIncidents(user: SessionUser): boolean {
  if (isCustomerAccount(user)) return false;
  return canSeeTickets(user);
}

export function canCreateMajorIncident(user: SessionUser): boolean {
  if (isCustomerAccount(user)) return false;
  return canCreateAnyTicket(user);
}

// REGLA: crea, edita, publica, crea tickets y resuelve quien crea tickets en un área del incidente (§2.9).
export function canManageMajorIncident(
  user: SessionUser,
  incident: { areaIds: readonly string[] },
): boolean {
  if (isCustomerAccount(user)) return false;
  return canCloseTicket(user, incident);
}

// REGLA: enlaza o quita un ticket quien lo gestiona, mientras no esté cerrado ni cancelado (§2.6).
export function canLinkTicketToIncident(
  user: SessionUser,
  ticket: TicketAccess & { status: string },
): boolean {
  if (isCustomerAccount(user)) return false;
  if (ticket.status === "CERRADO" || ticket.status === "CANCELADO")
    return false;
  return canManageTicket(user, ticket);
}

// REGLA: todo listado de incidentes pasa por aquí (regla 7). GG y Desarrollo de Negocios todos; quien ve tickets,
// los de sus áreas y los que agrupan un ticket que ve; el portal nunca por esta vía (ve el aviso por sus tickets,
// scopeCustomerTicketQuery).
export function scopeMajorIncidentQuery(
  user: SessionUser,
): Prisma.MajorIncidentWhereInput {
  if (!canSeeMajorIncidents(user)) return NOTHING;
  if (seesEverything(user)) return {};
  const areaIds = memberAreaIds(user);
  return {
    OR: [
      { areas: { some: { areaId: { in: areaIds } } } },
      { tickets: { some: scopeTicketQuery(user) } },
    ],
  };
}
