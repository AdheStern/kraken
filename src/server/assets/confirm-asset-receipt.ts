// src/server/assets/confirm-asset-receipt.ts
// La persona que tiene un equipo confirma que lo recibió (AGENTS.md §2.12 [CONFIRMAR]: un clic basta o hace
// falta el acta firmada). No cambia su lugar: solo marca la conformidad y se audita.
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { lockAsset } from "./lock-asset";

export async function confirmAssetReceipt(
  tx: Tx,
  userId: string,
  assetId: string,
  now: Date,
): Promise<void> {
  const asset = await lockAsset(tx, assetId);
  if (asset.custodianId !== userId)
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} no está a tu nombre.`,
    );
  if (asset.receiptConfirmedAt) return;
  await tx.asset.update({
    where: { id: asset.id },
    data: { receiptConfirmedAt: now },
  });
  await recordAudit(tx, {
    actorId: userId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "CONFIRMAR_RECEPCION",
    after: { receiptConfirmedAt: now.toISOString() },
  });
}
