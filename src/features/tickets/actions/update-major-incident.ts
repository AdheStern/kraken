// src/features/tickets/actions/update-major-incident.ts
// Edita un incidente mayor mientras está activo (AGENTS.md §2.6 «Incidente mayor», §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { updateMajorIncidentRecord } from "@/server/tickets/incidents/save-major-incident";
import {
  type UpdateMajorIncidentInput,
  updateMajorIncidentSchema,
} from "../schemas/major-incident-schemas";

export async function updateMajorIncident(
  input: UpdateMajorIncidentInput,
): Promise<ActionResult<{ incidentId: string }>> {
  const parsed = updateMajorIncidentSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { incidentId, ...fields } = parsed.data;
  return runUserAction("updateMajorIncident", async (tx, user) => {
    const result = await updateMajorIncidentRecord(
      tx,
      user,
      incidentId,
      fields,
    );
    if (!result.ok) return result;
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.incidente_mayor",
      entityId: incidentId,
      action: "EDITAR",
      before: result.data.before,
      after: fields,
    });
    return actionOk({ incidentId });
  });
}
