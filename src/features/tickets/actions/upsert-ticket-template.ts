// src/features/tickets/actions/upsert-ticket-template.ts
// Crea o edita una plantilla de ticket desde Administración (AGENTS.md §2.6, §7; decisión 2026-12-09).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { runUserAction } from "@/server/run-user-action";
import { saveTicketTemplate } from "@/server/tickets/save-ticket-template";
import {
  type TicketTemplateInput,
  ticketTemplateSchema,
} from "../schemas/ticket-template-schemas";

export async function upsertTicketTemplate(
  input: TicketTemplateInput,
): Promise<ActionResult<{ id: string }>> {
  const parsed = ticketTemplateSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("upsertTicketTemplate", (tx, user) =>
    saveTicketTemplate(tx, user, parsed.data),
  );
}
