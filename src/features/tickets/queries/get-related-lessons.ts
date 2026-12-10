// src/features/tickets/queries/get-related-lessons.ts
// Lecciones aprendidas parecidas a un ticket, de cualquier proyecto de documentación que el usuario ve, y la vista
// común de una lección en la pestaña Documentación (AGENTS.md §2.10; decisión 2026-12-10).
import {
  type RelatedTicketText,
  rankRelatedLessons,
} from "@/domain/documentation/rank-related-lessons";
import type { DocLessonView } from "@/features/documentation/types";
import { canDeleteDocument } from "@/server/authz/documentation-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";

// LIMITACIÓN: el texto de la lección vive en SharePoint, no en la base; se compara solo su título contra las más
// recientes. Con pocas lecciones basta ordenar en memoria (testeable, sin tsvector); si crecen, subir el tope o
// pasar a un índice de texto.
const MAX_CANDIDATES = 500;

export type TicketLessonView = DocLessonView & {
  projectId: string;
  projectName: string;
  phaseId: string;
  phaseName: string;
  isPhaseActive: boolean;
};

export const lessonSelect = {
  id: true,
  title: true,
  fileName: true,
  uploadedById: true,
  createdAt: true,
  updatedAt: true,
  uploadedBy: { select: { user: { select: { name: true } } } },
  updatedBy: { select: { user: { select: { name: true } } } },
  ticket: { select: { id: true, number: true } },
  phase: { select: { id: true, name: true, isActive: true } },
} as const;

type LessonRow = {
  id: string;
  title: string | null;
  fileName: string;
  uploadedById: string;
  createdAt: Date;
  updatedAt: Date | null;
  uploadedBy: { user: { name: string } };
  updatedBy: { user: { name: string } } | null;
  ticket: { id: string; number: number } | null;
  phase: { id: string; name: string; isActive: boolean };
  project: { id: string; name: string };
};

const dateTime = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function getRelatedLessons(
  user: SessionUser,
  ticket: RelatedTicketText,
): Promise<TicketLessonView[]> {
  const rows = await prisma.docDocument.findMany({
    where: {
      kind: "LECCION",
      project: scopeDocProjectQuery(user),
      OR: [{ ticketId: null }, { ticketId: { not: ticket.id } }],
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: MAX_CANDIDATES,
    select: {
      ...lessonSelect,
      ticketId: true,
      project: {
        select: {
          id: true,
          name: true,
          customerId: true,
          technologies: { select: { technology: { select: { name: true } } } },
        },
      },
    },
  });
  const ranked = rankRelatedLessons(
    ticket,
    rows.map((row) => ({
      ...row,
      title: row.title ?? row.fileName,
      customerId: row.project.customerId,
      technologyNames: row.project.technologies.map((t) => t.technology.name),
    })),
  );
  return toLessonViews(user, ranked);
}

export async function toLessonViews(
  user: SessionUser,
  rows: readonly LessonRow[],
): Promise<TicketLessonView[]> {
  const ticketIds = rows.flatMap((r) => (r.ticket ? [r.ticket.id] : []));
  const visible = ticketIds.length
    ? await prisma.ticket.findMany({
        where: { AND: [{ id: { in: ticketIds } }, scopeTicketQuery(user)] },
        select: { id: true },
      })
    : [];
  const visibleIds = new Set(visible.map((t) => t.id));
  return rows.map((d) => ({
    id: d.id,
    title: d.title ?? d.fileName,
    author: d.uploadedBy.user.name,
    lastEdit: d.updatedAt
      ? `Editada por ${d.updatedBy?.user.name ?? "un usuario dado de baja"} · ${dateTime.format(d.updatedAt)}`
      : dateTime.format(d.createdAt),
    canDelete: canDeleteDocument(user, d),
    ticket: d.ticket && { ...d.ticket, isVisible: visibleIds.has(d.ticket.id) },
    projectId: d.project.id,
    projectName: d.project.name,
    phaseId: d.phase.id,
    phaseName: d.phase.name,
    isPhaseActive: d.phase.isActive,
  }));
}
