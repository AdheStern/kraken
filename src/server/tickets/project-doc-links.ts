// src/server/tickets/project-doc-links.ts
// Enlaza o desenlaza un proyecto de tickets con un proyecto de documentación del mismo cliente; se audita sobre el
// proyecto de tickets (AGENTS.md §2.10, ADR-14; decisión 2026-12-10).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { scopeProjectQuery } from "@/server/authz/scope-project-query";
import { canLinkProjectDocs } from "@/server/authz/ticket-doc-permissions";
import type { Tx } from "@/server/db";

type Link = { projectId: string; docProjectId: string };

export async function linkProjectDocProject(
  tx: Tx,
  user: SessionUser,
  link: Link,
): Promise<ActionResult<null>> {
  const project = await loadProject(tx, user, link.projectId);
  if (!project.ok) return project;
  const docProject = await tx.docProject.findFirst({
    where: {
      AND: [
        { id: link.docProjectId, customerId: project.data.customerId },
        scopeDocProjectQuery(user),
      ],
    },
    select: { id: true },
  });
  if (!docProject)
    return actionError(
      "VALIDATION",
      "El proyecto de documentación no existe o no es del cliente del proyecto.",
    );
  const created = await tx.projectDocProject.createMany({
    data: [{ ...link, linkedById: user.id }],
    skipDuplicates: true,
  });
  if (created.count > 0) await audit(tx, user, link, "ENLAZAR_DOCUMENTACION");
  return actionOk(null);
}

// POR QUÉ: las lecciones ya escritas desde sus tickets conservan su ticket_id aunque se quite el enlace.
export async function unlinkProjectDocProject(
  tx: Tx,
  user: SessionUser,
  link: Link,
): Promise<ActionResult<null>> {
  const project = await loadProject(tx, user, link.projectId);
  if (!project.ok) return project;
  const removed = await tx.projectDocProject.deleteMany({ where: link });
  if (removed.count > 0)
    await audit(tx, user, link, "DESENLAZAR_DOCUMENTACION");
  return actionOk(null);
}

async function loadProject(
  tx: Tx,
  user: SessionUser,
  projectId: string,
): Promise<ActionResult<{ customerId: string }>> {
  const project = await tx.project.findFirst({
    where: { AND: [{ id: projectId }, scopeProjectQuery(user)] },
    select: { customerId: true, areas: { select: { areaId: true } } },
  });
  if (!project) return actionError("NOT_FOUND", "El proyecto ya no existe.");
  if (
    !canLinkProjectDocs(user, { areaIds: project.areas.map((a) => a.areaId) })
  )
    return actionError(
      "FORBIDDEN",
      "Solo el coordinador o el gerente de un área del proyecto enlaza su documentación.",
    );
  return actionOk({ customerId: project.customerId });
}

function audit(tx: Tx, user: SessionUser, link: Link, action: string) {
  return recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.proyecto",
    entityId: link.projectId,
    action,
    after: { docProjectId: link.docProjectId },
  });
}
