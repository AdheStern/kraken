// src/server/tickets/save-ticket-template.ts
// Crea o edita una plantilla de ticket y reemplaza su lista de subtareas, con su auditoría (AGENTS.md §2.6, ADR-14).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { canManageTicketTemplates } from "@/server/authz/ticket-template-permissions";
import type { Tx } from "@/server/db";

export type TicketTemplateDraft = {
  id: string | null;
  areaId: string;
  name: string;
  title: string;
  description: string;
  priority: "BAJA" | "MEDIA" | "ALTA" | "CRITICA";
  subtasks: { title: string }[];
};

const FORBIDDEN =
  "Solo gestionas las plantillas de las áreas que coordinas o gerencias.";

export async function saveTicketTemplate(
  tx: Tx,
  user: SessionUser,
  draft: TicketTemplateDraft,
): Promise<ActionResult<{ id: string }>> {
  if (!canManageTicketTemplates(user, draft))
    return actionError("FORBIDDEN", FORBIDDEN);
  const before = draft.id ? await loadTemplate(tx, draft.id) : null;
  if (draft.id && !before)
    return actionError(
      "NOT_FOUND",
      "La plantilla ya no existe. Recarga la página.",
    );
  // REGLA: moverla de área exige gestionar también la de origen.
  if (before && !canManageTicketTemplates(user, before))
    return actionError("FORBIDDEN", FORBIDDEN);
  const duplicate = await findDuplicateName(tx, draft);
  if (duplicate)
    return actionError(
      "CONFLICT",
      `El área ya tiene la plantilla «${duplicate.name}». Edítala o usa otro nombre.`,
    );
  const data = {
    areaId: draft.areaId,
    name: draft.name,
    title: draft.title,
    description: draft.description || null,
    priority: draft.priority,
  };
  const saved = draft.id
    ? await tx.ticketTemplate.update({ where: { id: draft.id }, data })
    : await tx.ticketTemplate.create({
        data: { ...data, createdById: user.id },
      });
  await replaceSubtasks(tx, saved.id, draft.subtasks);
  await recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.plantilla",
    entityId: saved.id,
    action: draft.id ? "EDITAR" : "CREAR",
    before,
    after: { ...data, subtasks: draft.subtasks.map((s) => s.title) },
  });
  return actionOk({ id: saved.id });
}

async function findDuplicateName(tx: Tx, draft: TicketTemplateDraft) {
  return tx.ticketTemplate.findFirst({
    where: {
      areaId: draft.areaId,
      name: { equals: draft.name, mode: "insensitive" },
      ...(draft.id ? { NOT: { id: draft.id } } : {}),
    },
    select: { name: true },
  });
}

async function replaceSubtasks(
  tx: Tx,
  templateId: string,
  subtasks: { title: string }[],
) {
  await tx.ticketTemplateSubtask.deleteMany({ where: { templateId } });
  await tx.ticketTemplateSubtask.createMany({
    data: subtasks.map((subtask, index) => ({
      templateId,
      order: index + 1,
      title: subtask.title,
    })),
  });
}

async function loadTemplate(tx: Tx, id: string) {
  const template = await tx.ticketTemplate.findUnique({
    where: { id },
    select: {
      areaId: true,
      name: true,
      title: true,
      description: true,
      priority: true,
      subtasks: { orderBy: { order: "asc" }, select: { title: true } },
    },
  });
  if (!template) return null;
  return { ...template, subtasks: template.subtasks.map((s) => s.title) };
}
