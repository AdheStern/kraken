// src/features/tickets/queries/get-ticket-docs.ts
// Documentación de un ticket: proyectos enlazados (suyos o heredados de su proyecto de tickets), los del cliente que
// se pueden enlazar, las lecciones escritas desde él y las fases activas donde escribir una (AGENTS.md §2.10;
// decisiones 2026-12-09 y 2026-12-10).
import { canDeleteDocument } from "@/server/authz/documentation-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeDocProjectQuery } from "@/server/authz/scope-doc-project-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import {
  canLinkTicketDocs,
  canWriteTicketLesson,
} from "@/server/authz/ticket-doc-permissions";
import { prisma } from "@/server/db";
import { selectFileStore } from "@/server/files/select-file-store";
import { linkedToTicket } from "@/server/tickets/ticket-linked-doc-projects";

type Option = { id: string; label: string };

// POR QUÉ: un enlace heredado del proyecto de tickets se quita desde el proyecto, no desde el ticket.
export type LinkedDocProject = Option & {
  isDirect: boolean;
  fromProject: string | null;
};

export type TicketLessonView = {
  id: string;
  title: string;
  author: string;
  lastEdit: string;
  canDelete: boolean;
  projectName: string;
  phaseName: string;
  isPhaseActive: boolean;
};

export type TicketDocs = {
  canLink: boolean;
  canWriteLesson: boolean;
  filesEnabled: boolean;
  linked: LinkedDocProject[];
  available: Option[];
  phases: Option[];
  lessons: TicketLessonView[];
};

const dateTime = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export async function getTicketDocs(
  user: SessionUser,
  ticketId: string,
): Promise<TicketDocs | null> {
  const ticket = await prisma.ticket.findFirst({
    where: { AND: [{ id: ticketId }, scopeTicketQuery(user)] },
    select: {
      status: true,
      customerId: true,
      ownerId: true,
      areas: { select: { areaId: true } },
      subtasks: { select: { assigneeId: true } },
    },
  });
  if (!ticket) return null;
  const access = {
    status: ticket.status,
    ownerId: ticket.ownerId,
    areaIds: ticket.areas.map((a) => a.areaId),
    subtaskAssigneeIds: ticket.subtasks.flatMap((s) =>
      s.assigneeId ? [s.assigneeId] : [],
    ),
  };
  const linked = await listLinked(user, ticketId);
  const [available, phases, lessons] = await Promise.all([
    prisma.docProject.findMany({
      where: {
        AND: [
          {
            customerId: ticket.customerId,
            id: { notIn: linked.map((p) => p.id) },
          },
          scopeDocProjectQuery(user),
        ],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.docPhase.findMany({
      where: { isActive: true },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true, name: true },
    }),
    listLessons(user, ticketId),
  ]);
  return {
    canLink: canLinkTicketDocs(user, access),
    canWriteLesson: canWriteTicketLesson(user, access),
    filesEnabled: selectFileStore() !== null,
    linked,
    available: available.map((p) => ({ id: p.id, label: p.name })),
    phases: phases.map((p) => ({ id: p.id, label: p.name })),
    lessons,
  };
}

async function listLinked(
  user: SessionUser,
  ticketId: string,
): Promise<LinkedDocProject[]> {
  const rows = await prisma.docProject.findMany({
    where: { AND: [linkedToTicket(ticketId), scopeDocProjectQuery(user)] },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      tickets: { where: { ticketId }, select: { ticketId: true } },
      ticketProjects: {
        where: { project: { tickets: { some: { id: ticketId } } } },
        select: { project: { select: { name: true } } },
      },
    },
  });
  return rows.map((p) => ({
    id: p.id,
    label: p.name,
    isDirect: p.tickets.length > 0,
    fromProject: p.ticketProjects[0]?.project.name ?? null,
  }));
}

async function listLessons(
  user: SessionUser,
  ticketId: string,
): Promise<TicketLessonView[]> {
  const rows = await prisma.docDocument.findMany({
    where: { ticketId, kind: "LECCION", project: scopeDocProjectQuery(user) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      fileName: true,
      uploadedById: true,
      createdAt: true,
      updatedAt: true,
      uploadedBy: { select: { user: { select: { name: true } } } },
      updatedBy: { select: { user: { select: { name: true } } } },
      project: { select: { name: true } },
      phase: { select: { name: true, isActive: true } },
    },
  });
  return rows.map((d) => ({
    id: d.id,
    title: d.title ?? d.fileName,
    author: d.uploadedBy.user.name,
    lastEdit: d.updatedAt
      ? `Editada por ${d.updatedBy?.user.name ?? "un usuario dado de baja"} · ${dateTime.format(d.updatedAt)}`
      : dateTime.format(d.createdAt),
    canDelete: canDeleteDocument(user, d),
    projectName: d.project.name,
    phaseName: d.phase.name,
    isPhaseActive: d.phase.isActive,
  }));
}
