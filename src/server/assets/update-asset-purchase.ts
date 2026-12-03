// src/server/assets/update-asset-purchase.ts
// Registra los datos de compra de un equipo: fecha, costo en USD y garantía (AGENTS.md §2.12). El costo es dato de
// costo (regla 12): lo escriben Administración y el GG; no mueve el equipo, se audita con el antes y el después.
import { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { lockAsset } from "./lock-asset";

export type AssetPurchaseData = {
  assetId: string;
  purchasedOn: string | null;
  purchaseCostUsd: string | null;
  warrantyUntil: string | null;
};

export async function updateAssetPurchase(
  tx: Tx,
  actorId: string,
  data: AssetPurchaseData,
): Promise<void> {
  const asset = await lockAsset(tx, data.assetId);
  const after = {
    purchasedOn: toDate(data.purchasedOn),
    purchaseCostUsd:
      data.purchaseCostUsd === null
        ? null
        : new Prisma.Decimal(data.purchaseCostUsd),
    warrantyUntil: toDate(data.warrantyUntil),
  };
  await tx.asset.update({ where: { id: asset.id }, data: after });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "DATOS_COMPRA",
    before: {
      purchasedOn: asset.purchasedOn,
      purchaseCostUsd: asset.purchaseCostUsd?.toFixed(2) ?? null,
      warrantyUntil: asset.warrantyUntil,
    },
    after: data,
  });
}

function toDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}
