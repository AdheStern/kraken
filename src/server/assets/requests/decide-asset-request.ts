// src/server/assets/requests/decide-asset-request.ts
// Aprueba o rechaza una solicitud de activo (AGENTS.md §2.12): la pendiente la decide el gerente de un área del
// beneficiario o el GG, nunca el beneficiario; la aprobada que TI no puede atender la rechaza TI, con motivo.
import { canTransitionAssetRequest } from "@/domain/assets/asset-state-machine";
import { recordAudit } from "@/server/audit/record-audit";
import {
  canDecideAssetRequest,
  canOperateAssets,
} from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "../asset-errors";
import { lockAssetRequest } from "./lock-asset-request";
import { beneficiaryAreaIds, itStaffIds } from "./request-people";

export type AssetRequestDecision = {
  requestId: string;
  approve: boolean;
  comment: string | null;
};

export async function decideAssetRequest(
  tx: Tx,
  user: SessionUser,
  data: AssetRequestDecision,
  now: Date,
): Promise<void> {
  const request = await lockAssetRequest(tx, data.requestId);
  const next = data.approve ? "APROBADA" : "RECHAZADA";
  if (!canTransitionAssetRequest(request.status, next))
    throw new AssetRuleError(
      "INVALID_STATE",
      `La solicitud N.º ${request.number} ya fue decidida o atendida.`,
    );
  const areas = await beneficiaryAreaIds(tx, request.beneficiaryId);
  const allowed =
    request.status === "APROBADA"
      ? canOperateAssets(user)
      : canDecideAssetRequest(user, {
          beneficiaryId: request.beneficiaryId,
          beneficiaryAreaIds: areas,
        });
  if (!allowed)
    throw new AssetRuleError(
      "VALIDATION",
      "No te corresponde decidir esta solicitud.",
    );
  if (!data.approve && !data.comment)
    throw new AssetRuleError("VALIDATION", "Escribe el motivo del rechazo.");
  await tx.assetRequest.update({
    where: { id: request.id },
    data: {
      status: next,
      decidedById: user.id,
      decidedAt: now,
      decisionComment: data.comment,
    },
  });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "activos.solicitud",
    entityId: request.id,
    action: data.approve ? "APROBAR" : "RECHAZAR",
    before: { status: request.status },
    after: { status: next, comment: data.comment },
  });
  await notifyDecision(tx, request, user.id, data);
}

async function notifyDecision(
  tx: Tx,
  request: { number: number; requesterId: string; beneficiaryId: string },
  actorId: string,
  data: AssetRequestDecision,
) {
  const text = data.approve
    ? "fue aprobada; TI te avisará cuando la atienda"
    : `fue rechazada: «${data.comment}»`;
  await notify(tx, {
    event: "ACTIVO_SOLICITUD",
    userIds: [request.requesterId, request.beneficiaryId].filter(
      (id) => id !== actorId,
    ),
    title: `Solicitud de activo N.º ${request.number}`,
    body: `Tu solicitud ${text}.`,
    link: "/activos/solicitudes",
  });
  if (data.approve)
    await notify(tx, {
      event: "ACTIVO_SOLICITUD",
      userIds: await itStaffIds(tx),
      title: `Solicitud de activo N.º ${request.number} aprobada`,
      body: "Está lista para atender: asigna el equipo o registra la devolución.",
      link: "/activos/solicitudes",
    });
}
