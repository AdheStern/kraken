// src/features/tickets/actions/unlink-ticket-doc-project.ts
// Quita el enlace de un ticket con un proyecto de documentación; sus lecciones quedan (AGENTS.md §2.10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { unlinkTicketDocProject as run } from "@/server/tickets/ticket-doc-links";
import {
  type TicketDocLinkInput,
  ticketDocLinkSchema,
} from "../schemas/ticket-doc-schemas";

export async function unlinkTicketDocProject(
  input: TicketDocLinkInput,
): Promise<ActionResult<null>> {
  const parsed = ticketDocLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", "Elige el ticket y el proyecto.");
  return runUserAction("unlinkTicketDocProject", (tx, user) =>
    run(tx, user, parsed.data),
  );
}
