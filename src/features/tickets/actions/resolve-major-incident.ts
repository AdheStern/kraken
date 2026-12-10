// src/features/tickets/actions/resolve-major-incident.ts
// Resuelve un incidente mayor: lleva a RESUELTO sus tickets elegibles con el resumen como comentario público y
// devuelve los omitidos; nunca cierra (AGENTS.md §2.6 «Incidente mayor», §7, §8; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import {
  type IncidentResolution,
  resolveMajorIncidentRecord,
} from "@/server/tickets/incidents/resolve-major-incident-record";
import {
  type ResolveMajorIncidentInput,
  resolveMajorIncidentSchema,
} from "../schemas/major-incident-schemas";

export async function resolveMajorIncident(
  input: ResolveMajorIncidentInput,
): Promise<ActionResult<IncidentResolution>> {
  const parsed = resolveMajorIncidentSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("resolveMajorIncident", async (tx, user) => {
    const result = await resolveMajorIncidentRecord(
      tx,
      user,
      parsed.data,
      new Date(),
    );
    if (result.ok)
      await recordAudit(tx, {
        actorId: user.id,
        entity: "tickets.incidente_mayor",
        entityId: parsed.data.incidentId,
        action: "RESOLVER",
        before: { status: "ACTIVO" },
        after: {
          status: "RESUELTO",
          summary: parsed.data.summary,
          ...result.data,
        },
      });
    return result;
  });
}
