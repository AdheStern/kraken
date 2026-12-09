// src/features/documentation/queries/get-doc-project-phases.ts
// Las fases de un proyecto de documentación con sus documentos y lecciones aprendidas, en el orden del catálogo
// (AGENTS.md §2.10).
// REGLA: una fase dada de baja solo aparece si el proyecto tiene documentos en ella, y no admite subidas.
import { canDeleteDocument } from "@/server/authz/documentation-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import { selectFileStore } from "@/server/files/select-file-store";
import type { DocLessonView, DocProjectPhases, DocumentView } from "../types";

const dateTime = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function getDocProjectPhases(
  user: SessionUser,
  projectId: string,
): Promise<DocProjectPhases> {
  const phases = await prisma.docPhase.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    include: {
      documents: {
        where: { projectId, project: scopeDocProjectQuery(user) },
        include: {
          uploadedBy: { select: { user: { select: { name: true } } } },
          updatedBy: { select: { user: { select: { name: true } } } },
          ticket: { select: { id: true, number: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  const visibleTickets = await listVisibleTickets(
    user,
    phases.flatMap((p) => p.documents.flatMap((d) => d.ticket?.id ?? [])),
  );
  return {
    filesEnabled: selectFileStore() !== null,
    phases: phases
      .filter((phase) => phase.isActive || phase.documents.length > 0)
      .map((phase) => ({
        id: phase.id,
        name: phase.name,
        isActive: phase.isActive,
        documents: phase.documents
          .filter((d) => d.kind === "ARCHIVO")
          .map((d) => toDocumentView(user, d)),
        lessons: phase.documents
          .filter((d) => d.kind === "LECCION")
          .map((d) => toLessonView(user, d, visibleTickets)),
      })),
  };
}

type Row = {
  id: string;
  kind: "ARCHIVO" | "LECCION";
  title: string | null;
  fileName: string;
  sizeBytes: number;
  uploadedById: string;
  createdAt: Date;
  updatedAt: Date | null;
  uploadedBy: { user: { name: string } };
  updatedBy: { user: { name: string } } | null;
  ticket: { id: string; number: number } | null;
};

async function listVisibleTickets(
  user: SessionUser,
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await prisma.ticket.findMany({
    where: { AND: [{ id: { in: ids } }, scopeTicketQuery(user)] },
    select: { id: true },
  });
  return new Set(rows.map((r) => r.id));
}

const toDocumentView = (user: SessionUser, d: Row): DocumentView => ({
  id: d.id,
  fileName: d.fileName,
  sizeBytes: d.sizeBytes,
  uploadedBy: d.uploadedBy.user.name,
  uploadedAt: dateTime.format(d.createdAt),
  canDelete: canDeleteDocument(user, d),
});

const toLessonView = (
  user: SessionUser,
  d: Row,
  visibleTickets: Set<string>,
): DocLessonView => ({
  id: d.id,
  title: d.title ?? d.fileName,
  author: d.uploadedBy.user.name,
  lastEdit: d.updatedAt
    ? `Editada por ${d.updatedBy?.user.name ?? "un usuario dado de baja"} · ${dateTime.format(d.updatedAt)}`
    : dateTime.format(d.createdAt),
  canDelete: canDeleteDocument(user, d),
  ticket: d.ticket && {
    ...d.ticket,
    isVisible: visibleTickets.has(d.ticket.id),
  },
});
