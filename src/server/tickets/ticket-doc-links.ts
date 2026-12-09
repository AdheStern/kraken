// src/server/tickets/ticket-doc-links.ts
// Enlaza o desenlaza un ticket con un proyecto de documentación de su cliente; se audita sobre el ticket
// (AGENTS.md §2.10, ADR-14; decisión 2026-12-09).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { canLinkTicketDocs } from "@/server/authz/ticket-doc-permissions";
import type { Tx } from "@/server/db";
import { loadTicketAccess } from "./load-ticket-access";

type Link = { ticketId: string; projectId: string };

export async function linkTicketDocProject(
  tx: Tx,
  user: SessionUser,
  link: Link,
): Promise<ActionResult<null>> {
  const denied = await checkAccess(tx, user, link.ticketId);
  if (denied) return denied;
  const project = await tx.docProject.findFirst({
    where: {
      AND: [
        {
          id: link.projectId,
          customer: { tickets: { some: { id: link.ticketId } } },
        },
        scopeDocProjectQuery(user),
      ],
    },
    select: { id: true },
  });
  if (!project)
    return actionError(
      "VALIDATION",
      "El proyecto de documentación no existe o no es del cliente del ticket.",
    );
  const created = await tx.ticketDocProject.createMany({
    data: [{ ...link, linkedById: user.id }],
    skipDuplicates: true,
  });
  if (created.count > 0) await audit(tx, user, link, "ENLAZAR_DOCUMENTACION");
  return actionOk(null);
}

// POR QUÉ: las lecciones ya escritas desde el ticket conservan su ticket_id aunque se quite el enlace.
export async function unlinkTicketDocProject(
  tx: Tx,
  user: SessionUser,
  link: Link,
): Promise<ActionResult<null>> {
  const denied = await checkAccess(tx, user, link.ticketId);
  if (denied) return denied;
  const removed = await tx.ticketDocProject.deleteMany({ where: link });
  if (removed.count > 0)
    await audit(tx, user, link, "DESENLAZAR_DOCUMENTACION");
  return actionOk(null);
}

async function checkAccess(
  tx: Tx,
  user: SessionUser,
  ticketId: string,
): Promise<ActionResult<null> | null> {
  const access = await loadTicketAccess(tx, ticketId);
  if (!access) return actionError("NOT_FOUND", "El ticket ya no existe.");
  if (!canLinkTicketDocs(user, access))
    return actionError(
      "FORBIDDEN",
      "Solo quien trabaja o gestiona el ticket enlaza su documentación.",
    );
  return null;
}

function audit(tx: Tx, user: SessionUser, link: Link, action: string) {
  return recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.ticket",
    entityId: link.ticketId,
    action,
    after: { projectId: link.projectId },
  });
}
