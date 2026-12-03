// src/server/assets/transfers/receive-asset-transfer.ts
// Recibe un traspaso de activos en el almacén de destino (AGENTS.md §2.12): todo lo que viajaba sale de TRANSITO
// con un movimiento TRASPASO_RECEPCION por cosa, en la misma transacción (regla 6).
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "../asset-errors";
import { lockItems, moveItems, sortedItems } from "./transfer-items";

export async function receiveAssetTransfer(
  tx: Tx,
  actorId: string,
  transferId: string,
  now: Date,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM activos.traspaso WHERE id = ${transferId}::uuid FOR UPDATE`;
  const transfer = await tx.assetTransfer.findUnique({
    where: { id: transferId },
    include: { lines: true },
  });
  if (!transfer)
    throw new AssetRuleError("NOT_FOUND", "El traspaso ya no existe.");
  if (transfer.status !== "EN_TRANSITO")
    throw new AssetRuleError(
      "INVALID_STATE",
      `El traspaso N.º ${transfer.number} ya se recibió.`,
    );
  const items = sortedItems({
    assetIds: transfer.lines.flatMap((l) => (l.assetId ? [l.assetId] : [])),
    componentIds: transfer.lines.flatMap((l) =>
      l.componentId ? [l.componentId] : [],
    ),
  });
  await lockItems(tx, items);
  const transit = await tx.assetWarehouse.findFirstOrThrow({
    where: { kind: "TRANSITO" },
  });
  const operation = await tx.assetOperation.create({
    data: {
      kind: "TRASPASO",
      actorId,
      reason: `Recepción del traspaso N.º ${transfer.number}`,
    },
  });
  await moveItems(tx, items, {
    operationId: operation.id,
    kind: "TRASPASO_RECEPCION",
    fromWarehouseId: transit.id,
    toWarehouseId: transfer.destinationId,
  });
  await tx.assetTransfer.update({
    where: { id: transfer.id },
    data: { status: "RECIBIDO", receivedById: actorId, receivedAt: now },
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.traspaso",
    entityId: transfer.id,
    action: "RECIBIR",
  });
}
