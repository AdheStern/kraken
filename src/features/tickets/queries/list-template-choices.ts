// src/features/tickets/queries/list-template-choices.ts
// Plantillas activas que se ofrecen al crear un ticket, con los títulos de sus subtareas en orden (AGENTS.md §2.6).
import type { TicketPriority } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketTemplateQuery } from "@/server/authz/ticket-template-permissions";
import { prisma } from "@/server/db";

export type TemplateChoice = {
  id: string;
  label: string;
  hint: string;
  areaId: string;
  title: string;
  description: string;
  priority: TicketPriority;
  subtasks: string[];
};

export async function listTemplateChoices(
  user: SessionUser,
): Promise<TemplateChoice[]> {
  const templates = await prisma.ticketTemplate.findMany({
    where: {
      AND: [
        scopeTicketTemplateQuery(user),
        { isActive: true, area: { isActive: true } },
      ],
    },
    orderBy: [{ area: { code: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      areaId: true,
      title: true,
      description: true,
      priority: true,
      area: { select: { code: true } },
      subtasks: { orderBy: { order: "asc" }, select: { title: true } },
    },
  });
  return templates.map((t) => ({
    id: t.id,
    label: t.name,
    hint: t.area.code,
    areaId: t.areaId,
    title: t.title,
    description: t.description ?? "",
    priority: t.priority,
    subtasks: t.subtasks.map((s) => s.title),
  }));
}
