// src/features/tickets/actions/unlink-ticket-from-incident.ts
// Quita un ticket de un incidente mayor activo (AGENTS.md §2.6 «Incidente mayor», §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { unlinkIncidentTicket } from "@/server/tickets/incidents/link-incident-ticket";
import {
  type IncidentTicketLinkInput,
  incidentTicketLinkSchema,
} from "../schemas/major-incident-schemas";

export async function unlinkTicketFromIncident(
  input: IncidentTicketLinkInput,
): Promise<ActionResult<{ ticketNumber: number; incidentNumber: number }>> {
  const parsed = incidentTicketLinkSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("unlinkTicketFromIncident", async (tx, user) => {
    const result = await unlinkIncidentTicket(tx, user, parsed.data);
    if (result.ok)
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.incidente_mayor",
        entityId: parsed.data.incidentId,
        action: "QUITAR_TICKET",
        before: parsed.data,
      });
    return result;
  });
}
