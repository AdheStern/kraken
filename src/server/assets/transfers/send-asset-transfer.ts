// src/server/assets/transfers/send-asset-transfer.ts
// Envía equipos y piezas sueltas de un almacén de activos a otro (AGENTS.md §2.12): pasan a TRANSITO con un
// movimiento TRASPASO_ENVIO por cosa y su lugar en la misma transacción (regla 6). Solo lo que está en el origen.
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "../asset-errors";
import {
  lockItems,
  moveItems,
  sortedItems,
  type TransferItems,
} from "./transfer-items";

export type NewAssetTransfer = TransferItems & {
  originId: string;
  destinationId: string;
  notes: string | null;
};

export async function sendAssetTransfer(
  tx: Tx,
  actorId: string,
  data: NewAssetTransfer,
): Promise<{ id: string; number: number }> {
  const items = sortedItems(data);
  if (items.assetIds.length + items.componentIds.length === 0)
    throw new AssetRuleError(
      "VALIDATION",
      "Elige al menos un equipo o una pieza.",
    );
  const transitId = await checkWarehouses(tx, data);
  await lockItems(tx, items);
  await checkAtOrigin(tx, items, data.originId);
  const transfer = await tx.assetTransfer.create({
    data: {
      originId: data.originId,
      destinationId: data.destinationId,
      notes: data.notes,
      sentById: actorId,
      lines: {
        create: [
          ...items.assetIds.map((assetId) => ({ assetId })),
          ...items.componentIds.map((componentId) => ({ componentId })),
        ],
      },
    },
  });
  const operation = await tx.assetOperation.create({
    data: {
      kind: "TRASPASO",
      actorId,
      reason: `Traspaso N.º ${transfer.number}`,
    },
  });
  await moveItems(tx, items, {
    operationId: operation.id,
    kind: "TRASPASO_ENVIO",
    fromWarehouseId: data.originId,
    toWarehouseId: transitId,
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.traspaso",
    entityId: transfer.id,
    action: "ENVIAR",
    after: data,
  });
  return { id: transfer.id, number: transfer.number };
}

async function checkAtOrigin(tx: Tx, items: TransferItems, originId: string) {
  const assets = await tx.asset.count({
    where: {
      id: { in: items.assetIds },
      status: "EN_ALMACEN",
      warehouseId: originId,
    },
  });
  const pieces = await tx.assetComponent.count({
    where: {
      id: { in: items.componentIds },
      status: "SUELTO",
      warehouseId: originId,
    },
  });
  if (assets !== items.assetIds.length || pieces !== items.componentIds.length)
    throw new AssetRuleError(
      "INVALID_STATE",
      "Algún equipo o pieza ya no está en el almacén de origen; vuelve a cargar.",
    );
}

// REGLA: de un almacén general o de reparación a otro distinto; el tránsito es solo el camino (§2.12).
async function checkWarehouses(
  tx: Tx,
  data: NewAssetTransfer,
): Promise<string> {
  if (data.originId === data.destinationId)
    throw new AssetRuleError(
      "VALIDATION",
      "El origen y el destino deben ser almacenes distintos.",
    );
  const ends = await tx.assetWarehouse.count({
    where: {
      id: { in: [data.originId, data.destinationId] },
      isActive: true,
      kind: { not: "TRANSITO" },
    },
  });
  if (ends !== 2)
    throw new AssetRuleError(
      "VALIDATION",
      "Elige almacenes de activos activos.",
    );
  const transit = await tx.assetWarehouse.findFirst({
    where: { kind: "TRANSITO", isActive: true },
  });
  if (!transit)
    throw new AssetRuleError(
      "INVALID_STATE",
      "Falta el almacén de tránsito de activos; pide al administrador que lo cree.",
    );
  return transit.id;
}
