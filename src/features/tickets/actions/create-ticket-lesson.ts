// src/features/tickets/actions/create-ticket-lesson.ts
// Escribe una lección aprendida desde un ticket resuelto o cerrado, en una fase de un proyecto enlazado; la lección
// recuerda su ticket (AGENTS.md §2.10; decisión 2026-12-09).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { canWriteTicketLesson } from "@/server/authz/ticket-doc-permissions";
import { prisma } from "@/server/db";
import { createDocLesson } from "@/server/documentation/create-doc-lesson";
import { selectFileStore } from "@/server/files/select-file-store";
import { getSessionUser } from "@/server/session";
import { loadTicketAccess } from "@/server/tickets/load-ticket-access";
import {
  type CreateTicketLessonInput,
  createTicketLessonSchema,
} from "../schemas/ticket-doc-schemas";

export async function createTicketLesson(
  input: CreateTicketLessonInput,
): Promise<ActionResult<{ documentId: string; fileName: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  const parsed = createTicketLessonSchema.safeParse(input);
  if (!parsed.success)
    return actionError(
      "VALIDATION",
      parsed.error.issues[0]?.message ?? "Revisa la lección.",
    );
  const store = selectFileStore();
  if (!store)
    return actionError(
      "EXTERNAL_UNAVAILABLE",
      "Los documentos no están configurados. Pide al administrador que conecte SharePoint.",
    );
  try {
    const issue = await checkTicket(user, parsed.data);
    if (issue) return issue;
    return await createDocLesson(user, parsed.data, store);
  } catch (error) {
    return toActionError(error, "createTicketLesson");
  }
}

// POR QUÉ: se valida antes de subir; la subida va fuera de la transacción (upload-document.ts).
async function checkTicket(
  user: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>,
  { ticketId, projectId }: { ticketId: string; projectId: string },
) {
  const [access, ticket, link] = await Promise.all([
    loadTicketAccess(prisma, ticketId),
    prisma.ticket.findUnique({
      where: { id: ticketId },
      select: { status: true },
    }),
    prisma.ticketDocProject.findUnique({
      where: { ticketId_projectId: { ticketId, projectId } },
      select: { ticketId: true },
    }),
  ]);
  if (!access || !ticket)
    return actionError("NOT_FOUND", "El ticket ya no existe.");
  if (!canWriteTicketLesson(user, { ...access, status: ticket.status }))
    return actionError(
      "FORBIDDEN",
      "La lección la escribe quien trabaja o gestiona el ticket, con el ticket resuelto o cerrado.",
    );
  if (!link)
    return actionError(
      "VALIDATION",
      "Enlaza primero el proyecto de documentación con el ticket.",
    );
  return null;
}
