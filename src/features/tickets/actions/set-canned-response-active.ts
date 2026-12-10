// src/features/tickets/actions/set-canned-response-active.ts
// Da de baja o reactiva una respuesta predefinida (borrado lógico de catálogo, AGENTS.md §4). Una de baja ya no se
// ofrece al comentar un ticket; los comentarios ya escritos no cambian.
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageCannedResponses } from "@/server/authz/canned-response-permissions";
import { runUserAction } from "@/server/run-user-action";
import { CANNED_RESPONSE_FORBIDDEN } from "@/server/tickets/save-canned-response";
import {
  type CannedResponseActiveInput,
  cannedResponseActiveSchema,
} from "../schemas/canned-response-schemas";

export async function setCannedResponseActive(
  input: CannedResponseActiveInput,
): Promise<ActionResult<null>> {
  const parsed = cannedResponseActiveSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { id, isActive } = parsed.data;
  return runUserAction("setCannedResponseActive", async (tx, user) => {
    const response = await tx.cannedResponse.findUnique({
      where: { id },
      select: { areaId: true },
    });
    if (!response)
      return actionError(
        "NOT_FOUND",
        "La respuesta ya no existe. Recarga la página.",
      );
    if (!canManageCannedResponses(user, response))
      return actionError("FORBIDDEN", CANNED_RESPONSE_FORBIDDEN);
    await tx.cannedResponse.update({ where: { id }, data: { isActive } });
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.respuesta_predefinida",
      entityId: id,
      action: isActive ? "REACTIVAR" : "BAJA",
      before: { isActive: !isActive },
      after: { isActive },
    });
    return actionOk(null);
  });
}
