// src/server/tickets/upload-ticket-request-attachment.ts
// Sube un adjunto de una solicitud de ticket al FileStore; al crearse el ticket pasa a ser suyo (ADR-16, AGENTS.md
// §2.6 «Solicitudes de ticket»).
// POR QUÉ: la subida va fuera de la transacción; si el registro falla se borra el archivo para no dejar huérfanos.
import { createHash, randomUUID } from "node:crypto";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { canWithdrawTicketRequest } from "@/server/authz/ticket-request-permissions";
import { prisma, runInTransaction } from "@/server/db";
import {
  type FileStore,
  MAX_ATTACHMENT_BYTES,
} from "@/server/files/file-store";
import { toSafeFileName } from "@/server/files/safe-file-name";
import { log } from "@/server/log";
import { lockTicketRequest } from "./lock-ticket-request";

export async function uploadTicketRequestAttachment(
  user: SessionUser,
  requestId: string,
  file: File,
  store: FileStore,
): Promise<ActionResult<{ attachmentId: string }>> {
  if (file.size === 0)
    return actionError("VALIDATION", "El archivo está vacío.");
  if (file.size > MAX_ATTACHMENT_BYTES)
    return actionError(
      "VALIDATION",
      "El archivo pesa más de 20 MB; comprímelo o súbelo por partes.",
    );
  const request = await prisma.ticketRequest.findUnique({
    where: { id: requestId },
    select: { number: true, requesterId: true },
  });
  // REGLA: adjunta quien pidió la solicitud, como quien la retira (§2.6).
  if (!request || !canWithdrawTicketRequest(user, request))
    return actionError("NOT_FOUND", "La solicitud no existe o no es tuya.");

  const data = new Uint8Array(await file.arrayBuffer());
  const fileName = toSafeFileName(file.name);
  const mimeType = file.type || "application/octet-stream";
  const stored = await store.put(
    `solicitudes/${request.number}/${randomUUID()}-${fileName}`,
    data,
    mimeType,
  );
  try {
    return await runInTransaction(async (tx) => {
      // TRAMPA: bloquea la solicitud; si la atendieron mientras subía, el adjunto ya no llegaría al ticket.
      const locked = await lockTicketRequest(tx, requestId);
      if (locked?.status !== "PENDIENTE") throw new AttachmentRejected();
      const attachment = await tx.ticketAttachment.create({
        data: {
          requestId,
          fileName,
          storagePath: stored.storagePath,
          sha256: createHash("sha256").update(data).digest("hex"),
          sizeBytes: data.byteLength,
          mimeType,
          uploadedById: user.id,
          // POR QUÉ: pasa al ticket al atenderse; el de una solicitud del portal es del cliente (§2.11).
          isPublic: Boolean(user.customer),
        },
        select: { id: true },
      });
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.adjunto",
        entityId: attachment.id,
        action: "SUBIR",
        after: {
          requestId,
          fileName,
          sizeBytes: data.byteLength,
          store: store.name,
        },
      });
      return actionOk({ attachmentId: attachment.id });
    });
  } catch (error) {
    await store.remove(stored.storagePath).catch((e: unknown) =>
      log("warn", "adjunto huérfano sin borrar", {
        storagePath: stored.storagePath,
        error: String(e),
      }),
    );
    if (error instanceof AttachmentRejected)
      return actionError(
        "INVALID_STATE",
        "La solicitud ya no está pendiente; adjunta el archivo en su ticket o pídeselo al encargado.",
      );
    throw error;
  }
}

class AttachmentRejected extends Error {}
