// src/features/tickets/actions/link-ticket-to-incident.ts
// Enlaza un ticket a un incidente mayor activo (AGENTS.md §2.6 «Incidente mayor», §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { linkIncidentTicket } from "@/server/tickets/incidents/link-incident-ticket";
import {
  type IncidentTicketLinkInput,
  incidentTicketLinkSchema,
} from "../schemas/major-incident-schemas";

export async function linkTicketToIncident(
  input: IncidentTicketLinkInput,
): Promise<ActionResult<{ ticketNumber: number; incidentNumber: number }>> {
  const parsed = incidentTicketLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("linkTicketToIncident", async (tx, user) => {
    const result = await linkIncidentTicket(tx, user, parsed.data);
    if (result.ok)
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.incidente_mayor",
        entityId: parsed.data.incidentId,
        action: "ENLAZAR_TICKET",
        after: parsed.data,
      });
    return result;
  });
}
