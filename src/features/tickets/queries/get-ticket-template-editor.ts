// src/features/tickets/queries/get-ticket-template-editor.ts
// Datos del formulario de una plantilla de ticket: las áreas que el usuario gestiona y, al editar, la plantilla
// con sus subtareas en orden (AGENTS.md §2.6). Una plantilla fuera de su alcance no existe para él.
import type { SelectOption } from "@/components/ui/option-select";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeTicketTemplateQuery,
  templateAreasManagedBy,
} from "@/server/authz/ticket-template-permissions";
import { prisma } from "@/server/db";
import type { TicketTemplateInput } from "../schemas/ticket-template-schemas";

export type TicketTemplateEditor = {
  areas: SelectOption[];
  template: (TicketTemplateInput & { isActive: boolean }) | null;
};

export async function getTicketTemplateEditor(
  user: SessionUser,
  id: string | null,
): Promise<TicketTemplateEditor | null> {
  const managed = templateAreasManagedBy(user);
  const areas = await prisma.area.findMany({
    where: { isActive: true, ...(managed && { id: { in: managed } }) },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const options = areas.map((area) => ({ id: area.id, label: area.name }));
  if (!id) return { areas: options, template: null };
  const template = await prisma.ticketTemplate.findFirst({
    where: { AND: [{ id }, scopeTicketTemplateQuery(user)] },
    select: {
      id: true,
      areaId: true,
      name: true,
      title: true,
      description: true,
      priority: true,
      isActive: true,
      subtasks: { orderBy: { order: "asc" }, select: { title: true } },
    },
  });
  if (!template) return null;
  return {
    areas: options,
    template: { ...template, description: template.description ?? "" },
  };
}
