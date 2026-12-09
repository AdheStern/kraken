// src/features/tickets/actions/set-ticket-template-active.ts
// Da de baja o reactiva una plantilla de ticket (borrado lógico de catálogo, AGENTS.md §4). Una plantilla de baja
// no se ofrece al crear tickets; los ya creados no cambian.
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageTicketTemplates } from "@/server/authz/ticket-template-permissions";
import { runUserAction } from "@/server/run-user-action";
import {
  type TicketTemplateActiveInput,
  ticketTemplateActiveSchema,
} from "../schemas/ticket-template-schemas";

export async function setTicketTemplateActive(
  input: TicketTemplateActiveInput,
): Promise<ActionResult<null>> {
  const parsed = ticketTemplateActiveSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { id, isActive } = parsed.data;
  return runUserAction("setTicketTemplateActive", async (tx, user) => {
    const template = await tx.ticketTemplate.findUnique({
      where: { id },
      select: { areaId: true },
    });
    if (!template)
      return actionError(
        "NOT_FOUND",
        "La plantilla ya no existe. Recarga la página.",
      );
    if (!canManageTicketTemplates(user, template))
      return actionError(
        "FORBIDDEN",
        "Solo gestionas las plantillas de las áreas que coordinas o gerencias.",
      );
    await tx.ticketTemplate.update({ where: { id }, data: { isActive } });
    await recordAudit(tx, {
      actorId: user.id,
      entity: "tickets.plantilla",
      entityId: id,
      action: isActive ? "REACTIVAR" : "BAJA",
      before: { isActive: !isActive },
      after: { isActive },
    });
    return actionOk(null);
  });
}
