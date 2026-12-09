// src/features/tickets/actions/link-ticket-doc-project.ts
// Enlaza un ticket con un proyecto de documentación de su cliente (AGENTS.md §2.10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { linkTicketDocProject as run } from "@/server/tickets/ticket-doc-links";
import {
  type TicketDocLinkInput,
  ticketDocLinkSchema,
} from "../schemas/ticket-doc-schemas";

export async function linkTicketDocProject(
  input: TicketDocLinkInput,
): Promise<ActionResult<null>> {
  const parsed = ticketDocLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", "Elige el ticket y el proyecto.");
  return runUserAction("linkTicketDocProject", (tx, user) =>
    run(tx, user, parsed.data),
  );
}
