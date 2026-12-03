// src/server/assets/return-asset.ts
// Registra la devolución de un equipo a un almacén general: una operación DEVOLUCION con su movimiento y el
// lugar del equipo en la misma transacción (AGENTS.md §2.12, regla 6). Sus piezas viajan con él.
import { canTransitionAsset } from "@/domain/assets/asset-state-machine";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "./asset-errors";
import { lockAsset } from "./lock-asset";

export type ReturnAssetData = {
  assetId: string;
  warehouseId: string;
  reason: string;
};

export async function returnAsset(
  tx: Tx,
  actorId: string,
  data: ReturnAssetData,
): Promise<{ operationId: string }> {
  const asset = await lockAsset(tx, data.assetId);
  if (!asset.custodianId || !canTransitionAsset(asset.status, "EN_ALMACEN"))
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} no está asignado a nadie.`,
    );
  const warehouse = await tx.assetWarehouse.findUnique({
    where: { id: data.warehouseId },
  });
  if (!warehouse?.isActive || warehouse.kind !== "GENERAL")
    throw new AssetRuleError(
      "VALIDATION",
      "Elige un almacén general de activos activo.",
    );
  const operation = await tx.assetOperation.create({
    data: { kind: "DEVOLUCION", actorId, reason: data.reason },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "DEVOLUCION",
      assetId: asset.id,
      fromCustodianId: asset.custodianId,
      toWarehouseId: warehouse.id,
    },
  });
  await tx.asset.update({
    where: { id: asset.id },
    data: {
      status: "EN_ALMACEN",
      custodianId: null,
      warehouseId: warehouse.id,
      receiptConfirmedAt: null,
    },
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "DEVOLVER",
    before: { custodianId: asset.custodianId },
    after: { warehouseId: warehouse.id, operationId: operation.id },
  });
  await notify(tx, {
    event: "ACTIVO_DEVUELTO",
    userIds: [asset.custodianId],
    title: `Se registró la devolución de ${asset.tag}`,
    body: `Quedó en ${warehouse.name}. Motivo: ${data.reason}.`,
    link: "/activos",
  });
  return { operationId: operation.id };
}
