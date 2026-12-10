// src/server/authz/ticket-doc-permissions.ts
// Quién enlaza un ticket o un proyecto de tickets con la documentación y escribe una lección aprendida desde el
// ticket (AGENTS.md §2.9, §2.10; decisiones 2026-12-09 y 2026-12-10).
import type { TicketStatus } from "@/generated/prisma/enums";
import { isCustomerAccount, type SessionUser } from "./roles";
import {
  canCreateTicket,
  canLogTime,
  canManageTicket,
  type TicketAccess,
} from "./ticket-permissions";

const LESSON_STATUSES: readonly TicketStatus[] = ["RESUELTO", "CERRADO"];

// REGLA: enlaza quien trabaja o gestiona el ticket; la cuenta de un cliente nunca (§2.11).
export function canLinkTicketDocs(
  user: SessionUser,
  ticket: TicketAccess,
): boolean {
  if (isCustomerAccount(user)) return false;
  return canManageTicket(user, ticket) || canLogTime(user, ticket);
}

// REGLA: la lección se escribe cuando ya se sabe qué se aprendió: con el ticket resuelto o cerrado.
export function canWriteTicketLesson(
  user: SessionUser,
  ticket: TicketAccess & { status: TicketStatus },
): boolean {
  return (
    LESSON_STATUSES.includes(ticket.status) && canLinkTicketDocs(user, ticket)
  );
}

// REGLA: enlaza un proyecto de tickets quien lo gestiona (crea tickets en sus áreas); sus tickets heredan el enlace.
export function canLinkProjectDocs(
  user: SessionUser,
  project: { areaIds: readonly string[] },
): boolean {
  if (isCustomerAccount(user)) return false;
  return canCreateTicket(user, project);
}
