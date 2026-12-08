// src/server/tickets/delete-ticket-attachment-record.ts
// Quita un adjunto de un ticket abierto: lo puede quitar quien lo subió o quien cierra el ticket (AGENTS.md §2.9).
// Devuelve la referencia para borrar el archivo del FileStore después de confirmar la transacción.
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import {
  canCloseTicket,
  canCommentTicket,
} from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";
import { loadTicketAccess } from "./load-ticket-access";

export async function deleteTicketAttachmentRecord(
  tx: Tx,
  user: SessionUser,
  { attachmentId }: { attachmentId: string },
): Promise<
  ActionResult<{ storagePath: string; fileName: string; ticketId: string }>
> {
  const attachment = await tx.ticketAttachment.findUnique({
    where: { id: attachmentId },
    select: {
      ticketId: true,
      fileName: true,
      storagePath: true,
      uploadedById: true,
      ticket: { select: { status: true } },
    },
  });
  // POR QUÉ: un adjunto de una solicitud que aún no es ticket no se quita desde aquí (§2.6).
  if (!attachment?.ticketId || !attachment.ticket)
    return actionError("NOT_FOUND", "El adjunto ya no existe.");
  const { ticketId, ticket } = attachment;
  const access = await loadTicketAccess(tx, ticketId);
  // REGLA: quien lo subió lo quita mientras siga trabajando en el ticket; quien lo cierra, siempre (§2.6).
  const allowed =
    access !== null &&
    ((attachment.uploadedById === user.id && canCommentTicket(user, access)) ||
      canCloseTicket(user, access));
  if (!allowed)
    return actionError(
      "FORBIDDEN",
      "Solo quien lo subió o quien cierra el ticket quita un adjunto.",
    );
  if (ticket.status === "CERRADO")
    return actionError(
      "INVALID_STATE",
      "El ticket está cerrado; sus adjuntos se conservan.",
    );
  await tx.ticketAttachment.delete({ where: { id: attachmentId } });
  return actionOk({
    storagePath: attachment.storagePath,
    fileName: attachment.fileName,
    ticketId,
  });
}
