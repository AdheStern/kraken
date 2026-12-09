// src/features/search/queries/search-lessons.ts
// Grupo «Lecciones» de la búsqueda global: lecciones aprendidas por título, hasta 5, que abren su proyecto en su
// fase (AGENTS.md §2.10, §5; decisión 2026-12-09). REGLA: pasa por scopeDocProjectQuery (regla 7).
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { prisma } from "@/server/db";
import type { SearchGroup } from "../types";

const TAKE = 5;

export async function searchLessons(
  user: SessionUser,
  query: string,
): Promise<SearchGroup> {
  const rows = await prisma.docDocument.findMany({
    where: {
      kind: "LECCION",
      title: { contains: query, mode: "insensitive" },
      project: scopeDocProjectQuery(user),
    },
    orderBy: { createdAt: "desc" },
    take: TAKE,
    select: {
      id: true,
      title: true,
      fileName: true,
      projectId: true,
      phaseId: true,
      project: { select: { name: true } },
      phase: { select: { name: true } },
    },
  });
  return {
    label: "Lecciones",
    items: rows.map((r) => ({
      id: r.id,
      label: r.title ?? r.fileName,
      hint: `${r.project.name} · ${r.phase.name}`,
      href: `/documentacion/${r.projectId}?fase=${r.phaseId}`,
    })),
  };
}
