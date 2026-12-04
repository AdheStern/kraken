// src/server/assets/change-asset-condition.ts
// Cambia la condición física de un activo o de una pieza: una operación CONDICION con su CAMBIO_CONDICION (antes
// y después) y la caché en la misma transacción (AGENTS.md §2.12, regla 6). Lo que está en BAJA ya no cambia.
import type { AssetCondition } from "@/domain/assets/asset-condition";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { lockAsset } from "./lock-asset";

export type ChangeConditionData = {
  target: { assetId: string } | { componentId: string };
  condition: AssetCondition;
  reason: string;
};

type Current = {
  id: string;
  label: string;
  condition: AssetCondition;
  isDisposed: boolean;
};

export async function changeAssetCondition(
  tx: Tx,
  actorId: string,
  data: ChangeConditionData,
): Promise<{ assetId: string | null; componentId: string | null }> {
  const isAsset = "assetId" in data.target;
  const current = await lockTarget(tx, data.target);
  if (current.isDisposed)
    throw new AssetRuleError(
      "INVALID_STATE",
      `${current.label} está dado de baja; su condición ya no cambia.`,
    );
  if (current.condition === data.condition)
    throw new AssetRuleError(
      "VALIDATION",
      `${current.label} ya tiene esa condición.`,
    );
  const ids = isAsset
    ? { assetId: current.id, componentId: null }
    : { assetId: null, componentId: current.id };
  const operation = await tx.assetOperation.create({
    data: { kind: "CONDICION", actorId, reason: data.reason },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "CAMBIO_CONDICION",
      ...ids,
      conditionBefore: current.condition,
      conditionAfter: data.condition,
    },
  });
  const update = {
    where: { id: current.id },
    data: { condition: data.condition },
  };
  if (isAsset) await tx.asset.update(update);
  else await tx.assetComponent.update(update);
  await recordAudit(tx, {
    actorId,
    entity: isAsset ? "activos.activo" : "activos.componente",
    entityId: current.id,
    action: "CAMBIO_CONDICION",
    before: { condition: current.condition },
    after: { condition: data.condition, reason: data.reason },
  });
  return ids;
}

async function lockTarget(
  tx: Tx,
  target: ChangeConditionData["target"],
): Promise<Current> {
  if ("assetId" in target) {
    const asset = await lockAsset(tx, target.assetId);
    return {
      id: asset.id,
      label: asset.tag,
      condition: asset.condition,
      isDisposed: asset.status === "BAJA",
    };
  }
  await tx.$queryRaw`SELECT id FROM activos.componente WHERE id = ${target.componentId}::uuid FOR UPDATE`;
  const piece = await tx.assetComponent.findUnique({
    where: { id: target.componentId },
    select: {
      id: true,
      serial: true,
      condition: true,
      status: true,
      componentType: { select: { name: true } },
    },
  });
  if (!piece)
    throw new AssetRuleError(
      "NOT_FOUND",
      "La pieza ya no existe; vuelve a cargar la pantalla.",
    );
  return {
    id: piece.id,
    label: `${piece.componentType.name}${piece.serial ? ` ${piece.serial}` : ""}`,
    condition: piece.condition,
    isDisposed: piece.status === "BAJA",
  };
}
