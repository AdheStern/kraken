// src/server/assets/assign-asset.ts
// Entrega un equipo del almacén general a una persona: una operación ASIGNACION con su movimiento, el lugar
// del equipo en la misma transacción y el aviso a quien lo recibe (AGENTS.md §2.12, regla 6).
import { canDeliverCondition } from "@/domain/assets/asset-condition";
import { canTransitionAsset } from "@/domain/assets/asset-state-machine";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "./asset-errors";
import { type LockedAsset, lockAsset } from "./lock-asset";

export type AssignAssetData = {
  assetId: string;
  custodianId: string;
  reason: string | null;
};

export async function assignAsset(
  tx: Tx,
  actorId: string,
  data: AssignAssetData,
): Promise<{ operationId: string }> {
  const asset = await lockAsset(tx, data.assetId);
  if (
    !canTransitionAsset(asset.status, "ASIGNADO") ||
    asset.warehouse?.kind !== "GENERAL"
  )
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} no está en un almacén general; solo se entrega desde ahí.`,
    );
  if (!canDeliverCondition(asset.condition))
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} está inoperativo; repáralo o cambia su condición antes de entregarlo.`,
    );
  await checkCustodian(tx, data.custodianId);
  const operation = await tx.assetOperation.create({
    data: { kind: "ASIGNACION", actorId, reason: data.reason },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "ASIGNACION",
      assetId: asset.id,
      fromWarehouseId: asset.warehouseId,
      toCustodianId: data.custodianId,
    },
  });
  await tx.asset.update({
    where: { id: asset.id },
    data: {
      status: "ASIGNADO",
      warehouseId: null,
      custodianId: data.custodianId,
      receiptConfirmedAt: null,
    },
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "ASIGNAR",
    before: { warehouseId: asset.warehouseId },
    after: { custodianId: data.custodianId, operationId: operation.id },
  });
  await notifyCustodian(tx, asset, data.custodianId);
  return { operationId: operation.id };
}

async function checkCustodian(tx: Tx, userId: string): Promise<void> {
  const person = await tx.userProfile.findUnique({
    where: { userId },
    select: { isActive: true, customerId: true },
  });
  // REGLA: los activos son del personal de DIMA; una cuenta del portal de clientes nunca los recibe (§2.11).
  if (!person?.isActive || person.customerId)
    throw new AssetRuleError(
      "VALIDATION",
      "Elige a una persona activa del personal de DIMA.",
    );
}

async function notifyCustodian(
  tx: Tx,
  asset: LockedAsset,
  userId: string,
): Promise<void> {
  const what = [asset.category.name, asset.brand?.name, asset.model]
    .filter(Boolean)
    .join(" ");
  await notify(tx, {
    event: "ACTIVO_ASIGNADO",
    userIds: [userId],
    title: `Te entregaron ${asset.tag}`,
    body: `${what}. Confirma en Kraken que lo recibiste.`,
    link: `/activos/${asset.id}`,
  });
}
