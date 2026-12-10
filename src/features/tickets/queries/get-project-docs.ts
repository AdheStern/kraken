// src/features/tickets/queries/get-project-docs.ts
// Proyectos de documentación enlazados a un proyecto de tickets y los de su cliente que se pueden enlazar
// (AGENTS.md §2.10; decisión 2026-12-10).
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { canLinkProjectDocs } from "@/server/authz/ticket-doc-permissions";
import { prisma } from "@/server/db";

type Option = { id: string; label: string };

export type ProjectDocs = {
  canLink: boolean;
  linked: Option[];
  available: Option[];
};

export async function getProjectDocs(
  user: SessionUser,
  project: { id: string; customerId: string; areaIds: string[] },
): Promise<ProjectDocs> {
  const canLink = canLinkProjectDocs(user, project);
  const visible = scopeDocProjectQuery(user);
  const linkedHere = { ticketProjects: { some: { projectId: project.id } } };
  const [linked, available] = await Promise.all([
    prisma.docProject.findMany({
      where: { AND: [linkedHere, visible] },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    canLink
      ? prisma.docProject.findMany({
          where: {
            AND: [{ customerId: project.customerId, NOT: linkedHere }, visible],
          },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : [],
  ]);
  const toOption = (p: { id: string; name: string }) => ({
    id: p.id,
    label: p.name,
  });
  return {
    canLink,
    linked: linked.map(toOption),
    available: available.map(toOption),
  };
}
