// src/server/tickets/save-canned-response.ts
// Crea o edita una respuesta predefinida con su auditoría (AGENTS.md §2.6, ADR-14; decisión 2026-12-10).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageCannedResponses } from "@/server/authz/canned-response-permissions";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";

export type CannedResponseDraft = {
  id: string | null;
  areaId: string;
  name: string;
  body: string;
  isPublic: boolean;
};

export const CANNED_RESPONSE_FORBIDDEN =
  "Solo gestionas las respuestas predefinidas de las áreas que coordinas o gerencias.";

export async function saveCannedResponse(
  tx: Tx,
  user: SessionUser,
  draft: CannedResponseDraft,
): Promise<ActionResult<{ id: string }>> {
  if (!canManageCannedResponses(user, draft))
    return actionError("FORBIDDEN", CANNED_RESPONSE_FORBIDDEN);
  const before = draft.id
    ? await tx.cannedResponse.findUnique({
        where: { id: draft.id },
        select: { areaId: true, name: true, body: true, isPublic: true },
      })
    : null;
  if (draft.id && !before)
    return actionError(
      "NOT_FOUND",
      "La respuesta ya no existe. Recarga la página.",
    );
  // REGLA: moverla de área exige gestionar también la de origen.
  if (before && !canManageCannedResponses(user, before))
    return actionError("FORBIDDEN", CANNED_RESPONSE_FORBIDDEN);
  const duplicate = await tx.cannedResponse.findFirst({
    where: {
      areaId: draft.areaId,
      name: { equals: draft.name, mode: "insensitive" },
      ...(draft.id ? { NOT: { id: draft.id } } : {}),
    },
    select: { name: true },
  });
  if (duplicate)
    return actionError(
      "CONFLICT",
      `El área ya tiene la respuesta «${duplicate.name}». Edítala o usa otro nombre.`,
    );
  const { id, ...data } = draft;
  const saved = id
    ? await tx.cannedResponse.update({ where: { id }, data })
    : await tx.cannedResponse.create({
        data: { ...data, createdById: user.id },
      });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.respuesta_predefinida",
    entityId: saved.id,
    action: id ? "EDITAR" : "CREAR",
    before,
    after: data,
  });
  return actionOk({ id: saved.id });
}
