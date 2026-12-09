// src/server/tickets/ticket-template-subtasks.ts
// Plantilla elegida al crear un ticket: valida que esté activa, que el usuario la vea y que su área sea del ticket, y
// crea sus subtareas sin asignar en el orden de la plantilla (AGENTS.md §2.6; decisión 2026-12-09).
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketTemplateQuery } from "@/server/authz/ticket-template-permissions";
import type { Tx } from "@/server/db";

// POR QUÉ: devuelve el motivo del rechazo en lugar de lanzar, para validar antes de escribir nada.
export async function loadTemplateSubtasks(
  tx: Tx,
  user: SessionUser,
  input: { templateId?: string | null; areaIds: string[] },
): Promise<{ titles: string[] } | string> {
  if (!input.templateId) return { titles: [] };
  const template = await tx.ticketTemplate.findFirst({
    where: {
      AND: [
        { id: input.templateId, isActive: true },
        scopeTicketTemplateQuery(user),
      ],
    },
    select: {
      areaId: true,
      subtasks: { orderBy: { order: "asc" }, select: { title: true } },
    },
  });
  if (!template)
    return "La plantilla no existe, está dada de baja o no es de tus áreas.";
  if (!input.areaIds.includes(template.areaId))
    return "El área de la plantilla debe estar entre las del ticket.";
  return { titles: template.subtasks.map((s) => s.title) };
}

export async function createTemplateSubtasks(
  tx: Tx,
  user: SessionUser,
  ticketId: string,
  titles: string[],
  now: Date,
): Promise<void> {
  if (titles.length === 0) return;
  await tx.subtask.createMany({
    data: titles.map((title, index) => ({
      ticketId,
      title,
      createdById: user.id,
      // TRAMPA: el detalle ordena las subtareas por creado_en; un milisegundo por paso conserva el orden.
      createdAt: new Date(now.getTime() + index),
    })),
  });
}
