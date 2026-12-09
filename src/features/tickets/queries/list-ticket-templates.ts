// src/features/tickets/queries/list-ticket-templates.ts
// Plantillas de ticket que el usuario gestiona, para su lista en Administración (AGENTS.md §2.6, regla 7).
import type { TicketPriority } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketTemplateQuery } from "@/server/authz/ticket-template-permissions";
import { prisma } from "@/server/db";

export type TicketTemplateRow = {
  id: string;
  areaName: string;
  name: string;
  title: string;
  priority: TicketPriority;
  isActive: boolean;
  subtaskCount: number;
};

export async function listTicketTemplates(
  user: SessionUser,
): Promise<TicketTemplateRow[]> {
  const rows = await prisma.ticketTemplate.findMany({
    where: scopeTicketTemplateQuery(user),
    orderBy: [{ area: { name: "asc" } }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      title: true,
      priority: true,
      isActive: true,
      area: { select: { name: true } },
      _count: { select: { subtasks: true } },
    },
  });
  return rows.map(({ area, _count, ...row }) => ({
    ...row,
    areaName: area.name,
    subtaskCount: _count.subtasks,
  }));
}
