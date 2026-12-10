// src/features/tickets/queries/get-canned-response-editor.ts
// Datos del formulario de una respuesta predefinida: las áreas que el usuario gestiona y, al editar, la respuesta
// (AGENTS.md §2.6). Una respuesta fuera de su alcance no existe para él.
import type { SelectOption } from "@/components/ui/option-select";
import { scopeCannedResponseQuery } from "@/server/authz/canned-response-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { templateAreasManagedBy } from "@/server/authz/ticket-template-permissions";
import { prisma } from "@/server/db";
import type { CannedResponseInput } from "../schemas/canned-response-schemas";

export type CannedResponseEditor = {
  areas: SelectOption[];
  response: (CannedResponseInput & { isActive: boolean }) | null;
};

export async function getCannedResponseEditor(
  user: SessionUser,
  id: string | null,
): Promise<CannedResponseEditor | null> {
  const managed = templateAreasManagedBy(user);
  const areas = await prisma.area.findMany({
    where: { isActive: true, ...(managed && { id: { in: managed } }) },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  const options = areas.map((area) => ({ id: area.id, label: area.name }));
  if (!id) return { areas: options, response: null };
  const response = await prisma.cannedResponse.findFirst({
    where: { AND: [{ id }, scopeCannedResponseQuery(user)] },
    select: {
      id: true,
      areaId: true,
      name: true,
      body: true,
      isPublic: true,
      isActive: true,
    },
  });
  return response ? { areas: options, response } : null;
}
