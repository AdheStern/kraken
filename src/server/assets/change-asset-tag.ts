// src/server/assets/change-asset-tag.ts
// Corrige la etiqueta de un activo (p. ej. para que coincida con la física): una operación ETIQUETA con su
// CAMBIO_ETIQUETA (anterior y nueva) y la caché en la misma transacción (AGENTS.md §2.12, regla 6).
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { isAssetTagTaken } from "./is-asset-tag-taken";
import { lockAsset } from "./lock-asset";

export type ChangeAssetTagData = {
  assetId: string;
  // Ya normalizada con parseAssetTag.
  tag: string;
  reason: string;
};

export async function changeAssetTag(
  tx: Tx,
  actorId: string,
  data: ChangeAssetTagData,
): Promise<void> {
  const asset = await lockAsset(tx, data.assetId);
  if (asset.status === "BAJA")
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} está dado de baja; su etiqueta ya no cambia.`,
    );
  if (asset.tag === data.tag)
    throw new AssetRuleError(
      "VALIDATION",
      `${asset.tag} ya tiene esa etiqueta.`,
    );
  // REGLA: una etiqueta no se reutiliza (§2.12): ni la de otro equipo ni la que otro tuvo antes.
  if (await isAssetTagTaken(tx, data.tag))
    throw new AssetRuleError(
      "CONFLICT",
      `${data.tag} es o fue la etiqueta de otro equipo; una etiqueta no se reutiliza. Elige otra.`,
    );
  const operation = await tx.assetOperation.create({
    data: { kind: "ETIQUETA", actorId, reason: data.reason },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "CAMBIO_ETIQUETA",
      assetId: asset.id,
      tagBefore: asset.tag,
      tagAfter: data.tag,
    },
  });
  await tx.asset.update({ where: { id: asset.id }, data: { tag: data.tag } });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "CAMBIO_ETIQUETA",
    before: { tag: asset.tag },
    after: { tag: data.tag, reason: data.reason },
  });
}
