// src/features/tickets/actions/create-major-incident.ts
// Crea un incidente mayor con sus áreas (AGENTS.md §2.6 «Incidente mayor», §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { createMajorIncidentRecord } from "@/server/tickets/incidents/save-major-incident";
import {
  type MajorIncidentInput,
  majorIncidentSchema,
} from "../schemas/major-incident-schemas";

export async function createMajorIncident(
  input: MajorIncidentInput,
): Promise<ActionResult<{ incidentId: string; number: number }>> {
  const parsed = majorIncidentSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("createMajorIncident", async (tx, user) => {
    const result = await createMajorIncidentRecord(
      tx,
      user,
      parsed.data,
      new Date(),
    );
    if (result.ok)
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.incidente_mayor",
        entityId: result.data.incidentId,
        action: "CREAR",
        after: parsed.data,
      });
    return result;
  });
}
