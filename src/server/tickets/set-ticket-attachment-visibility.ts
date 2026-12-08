// src/server/tickets/set-ticket-attachment-visibility.ts
// Marca un adjunto de un ticket como visible para el cliente o interno, y lo audita (AGENTS.md §2.11).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { canShareTicketAttachment } from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";
import { loadTicketAccess } from "./load-ticket-access";

export type AttachmentVisibilityChange = {
  attachmentId: string;
  isPublic: boolean;
};

export async function setTicketAttachmentVisibility(
  tx: Tx,
  user: SessionUser,
  { attachmentId, isPublic }: AttachmentVisibilityChange,
): Promise<ActionResult<null>> {
  const attachment = await tx.ticketAttachment.findUnique({
    where: { id: attachmentId },
    select: { ticketId: true, fileName: true, isPublic: true },
  });
  if (!attachment?.ticketId)
    return actionError("NOT_FOUND", "El adjunto ya no existe.");
  const access = await loadTicketAccess(tx, attachment.ticketId);
  if (!access || !canShareTicketAttachment(user, access))
    return actionError(
      "FORBIDDEN",
      "Solo quienes trabajan o gestionan el ticket deciden qué ve el cliente.",
    );
  if (attachment.isPublic === isPublic) return actionOk(null);
  await tx.ticketAttachment.update({
    where: { id: attachmentId },
    data: { isPublic },
  });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.adjunto",
    entityId: attachmentId,
    action: "CAMBIAR_VISIBILIDAD",
    before: { isPublic: attachment.isPublic },
    after: {
      isPublic,
      ticketId: attachment.ticketId,
      fileName: attachment.fileName,
    },
  });
  return actionOk(null);
}
