// src/features/tickets/actions/upload-ticket-request-attachment.ts
// Sube un adjunto a una solicitud de ticket recién enviada (AGENTS.md §2.6 «Solicitudes de ticket», ADR-16).
"use server";

import { z } from "zod";
import { type ActionResult, actionError } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { selectFileStore } from "@/server/files/select-file-store";
import { getSessionUser } from "@/server/session";
import { uploadTicketRequestAttachment as upload } from "@/server/tickets/upload-ticket-request-attachment";

const requestIdSchema = z.uuid();

export async function uploadTicketRequestAttachment(
  form: FormData,
): Promise<ActionResult<{ attachmentId: string }>> {
  const user = await getSessionUser();
  if (!user)
    return actionError(
      "UNAUTHENTICATED",
      "Tu sesión expiró. Vuelve a iniciar sesión.",
    );
  const requestId = requestIdSchema.safeParse(form.get("requestId"));
  const file = form.get("file");
  if (!requestId.success || !(file instanceof File))
    return actionError("VALIDATION", "Elige un archivo para subir.");
  const store = selectFileStore();
  if (!store)
    return actionError(
      "EXTERNAL_UNAVAILABLE",
      "Los adjuntos no están configurados. Pide al administrador que conecte SharePoint.",
    );
  try {
    return await upload(user, requestId.data, file, store);
  } catch (error) {
    return toActionError(error, "uploadTicketRequestAttachment");
  }
}
