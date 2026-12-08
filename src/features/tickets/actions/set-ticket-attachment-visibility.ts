// src/features/tickets/actions/set-ticket-attachment-visibility.ts
// Muestra u oculta al cliente un adjunto del ticket (AGENTS.md §2.11).
"use server";

import { z } from "zod";
import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { setTicketAttachmentVisibility as setVisibility } from "@/server/tickets/set-ticket-attachment-visibility";

const schema = z.object({ attachmentId: z.uuid(), isPublic: z.boolean() });

export async function setTicketAttachmentVisibility(
  input: z.infer<typeof schema>,
): Promise<ActionResult<null>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return actionError("VALIDATION", "Adjunto inválido.");
  return runUserAction("setTicketAttachmentVisibility", (tx, user) =>
    setVisibility(tx, user, parsed.data),
  );
}
