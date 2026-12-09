// src/server/authz/ticket-doc-permissions.ts
// Quién enlaza un ticket con la documentación y escribe una lección aprendida desde él (AGENTS.md §2.9, §2.10;
// decisión 2026-12-09).
import type { TicketStatus } from "@/generated/prisma/enums";
import { isCustomerAccount, type SessionUser } from "./roles";
import {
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
