// src/server/assets/requests/fulfill-asset-request.ts
// TI atiende una solicitud aprobada (AGENTS.md §2.12): entrega un equipo del almacén al beneficiario (nuevo o
// reemplazo) o registra la devolución del equipo pedido, y la solicitud queda ATENDIDA con esa operación, todo en
// la misma transacción. Quien la pidió la retira mientras está pendiente.
import { canTransitionAssetRequest } from "@/domain/assets/asset-state-machine";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "../asset-errors";
import { assignAsset } from "../assign-asset";
import { returnAsset } from "../return-asset";
import { lockAssetRequest } from "./lock-asset-request";

export type AssetRequestFulfillment = {
  requestId: string;
  // Equipo del almacén que se entrega (nuevo o reemplazo).
  assetId: string | null;
  // Almacén al que vuelve el equipo (devolución).
  warehouseId: string | null;
};

export async function fulfillAssetRequest(
  tx: Tx,
  actorId: string,
  data: AssetRequestFulfillment,
  now: Date,
): Promise<{ operationId: string }> {
  const request = await lockAssetRequest(tx, data.requestId);
  if (!canTransitionAssetRequest(request.status, "ATENDIDA"))
    throw new AssetRuleError(
      "INVALID_STATE",
      `La solicitud N.º ${request.number} no está aprobada.`,
    );
  const reason = `Solicitud N.º ${request.number}: ${request.reason}`;
  const { operationId } =
    request.kind === "DEVOLUCION"
      ? await returnAsset(tx, actorId, {
          assetId: request.assetId ?? "",
          warehouseId: data.warehouseId ?? "",
          reason,
        })
      : await assignAsset(tx, actorId, {
          assetId: data.assetId ?? "",
          custodianId: request.beneficiaryId,
          reason,
        });
  await tx.assetRequest.update({
    where: { id: request.id },
    data: { status: "ATENDIDA", operationId, fulfilledAt: now },
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.solicitud",
    entityId: request.id,
    action: "ATENDER",
    after: { operationId },
  });
  await notify(tx, {
    event: "ACTIVO_SOLICITUD",
    userIds: [request.requesterId].filter((id) => id !== request.beneficiaryId),
    title: `Solicitud de activo N.º ${request.number} atendida`,
    body: "TI registró la entrega o la devolución que pediste.",
    link: "/activos/solicitudes",
  });
  return { operationId };
}

export async function withdrawAssetRequest(
  tx: Tx,
  userId: string,
  requestId: string,
): Promise<void> {
  const request = await lockAssetRequest(tx, requestId);
  if (request.requesterId !== userId)
    throw new AssetRuleError(
      "VALIDATION",
      "Solo quien pidió la solicitud la puede retirar.",
    );
  if (!canTransitionAssetRequest(request.status, "RETIRADA"))
    throw new AssetRuleError(
      "INVALID_STATE",
      `La solicitud N.º ${request.number} ya fue decidida.`,
    );
  await tx.assetRequest.update({
    where: { id: request.id },
    data: { status: "RETIRADA" },
  });
  await recordAudit(tx, {
    actorId: userId,
    entity: "activos.solicitud",
    entityId: request.id,
    action: "RETIRAR",
  });
}
