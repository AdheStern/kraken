// src/features/tickets/actions/post-incident-update.ts
// Publica una actualización de un incidente mayor: comentario público en sus tickets abiertos y aviso a las
// cuentas del portal afectadas (AGENTS.md §2.6 «Incidente mayor», §2.11, §7; decisión 2026-12-10).
"use server";

import { type ActionResult, actionError } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { runUserAction } from "@/server/run-user-action";
import { postIncidentUpdateRecord } from "@/server/tickets/incidents/post-incident-update-record";
import {
  type IncidentUpdateInput,
  incidentUpdateSchema,
} from "../schemas/major-incident-schemas";

export async function postIncidentUpdate(input: IncidentUpdateInput): Promise<
  ActionResult<{
    updateId: string;
    commented: number[];
    notAllowed: number[];
  }>
> {
  const parsed = incidentUpdateSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  return runUserAction("postIncidentUpdate", async (tx, user) => {
    const result = await postIncidentUpdateRecord(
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
        action: "PUBLICAR_ACTUALIZACION",
        after: { body: parsed.data.body, tickets: result.data.commented },
      });
    return result;
  });
}
