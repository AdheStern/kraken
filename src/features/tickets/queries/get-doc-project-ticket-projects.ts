// src/features/tickets/queries/get-doc-project-ticket-projects.ts
// Proyectos de tickets enlazados a un proyecto de documentación, con su baja si quien mira los gestiona, y los del
// mismo cliente que puede enlazar (AGENTS.md §2.10; decisión 2026-12-10).
import type { LinkedItem } from "@/components/links/linked-items";
import type { SessionUser } from "@/server/authz/roles";
import { scopeProjectQuery } from "@/server/authz/scope-project-query";
import { canLinkProjectDocs } from "@/server/authz/ticket-doc-permissions";
import { prisma } from "@/server/db";

export type DocProjectTicketProjects = {
  linked: LinkedItem[];
  available: { id: string; label: string }[];
};

const SELECT = {
  id: true,
  name: true,
  areas: { select: { areaId: true } },
} as const;

export async function getDocProjectTicketProjects(
  user: SessionUser,
  docProject: { id: string; customerId: string },
): Promise<DocProjectTicketProjects> {
  const linkedHere = { docProjects: { some: { docProjectId: docProject.id } } };
  const visible = scopeProjectQuery(user);
  const [linked, candidates] = await Promise.all([
    prisma.project.findMany({
      where: { AND: [linkedHere, visible] },
      orderBy: { name: "asc" },
      select: SELECT,
    }),
    prisma.project.findMany({
      where: {
        AND: [
          {
            customerId: docProject.customerId,
            status: "ACTIVO",
            NOT: linkedHere,
          },
          visible,
        ],
      },
      orderBy: { name: "asc" },
      select: SELECT,
    }),
  ]);
  const canLink = (p: (typeof linked)[number]) =>
    canLinkProjectDocs(user, { areaIds: p.areas.map((a) => a.areaId) });
  return {
    linked: linked.map((p) => ({
      id: p.id,
      label: p.name,
      href: `/tickets/proyectos/${p.id}`,
      canUnlink: canLink(p),
    })),
    available: candidates
      .filter(canLink)
      .map((p) => ({ id: p.id, label: p.name })),
  };
}
