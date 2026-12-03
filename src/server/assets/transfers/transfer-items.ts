// src/server/assets/transfers/transfer-items.ts
// Lo que comparten el envío y la recepción de un traspaso de activos (AGENTS.md §2.12): bloquear equipos y piezas en
// orden de id y moverlos de un almacén a otro con un movimiento por cosa y su lugar en la misma transacción.
import type { Tx } from "@/server/db";

export type TransferItems = { assetIds: string[]; componentIds: string[] };

type Leg = {
  operationId: string;
  kind: "TRASPASO_ENVIO" | "TRASPASO_RECEPCION";
  fromWarehouseId: string;
  toWarehouseId: string;
};

export function sortedItems(items: TransferItems): TransferItems {
  return {
    assetIds: [...new Set(items.assetIds)].sort(),
    componentIds: [...new Set(items.componentIds)].sort(),
  };
}

// TRAMPA: bloquear en orden de id evita el abrazo mortal con otro traspaso, una entrega o una operación de taller.
export async function lockItems(tx: Tx, items: TransferItems): Promise<void> {
  await tx.$queryRaw`SELECT id FROM activos.activo WHERE id = ANY(${items.assetIds}::uuid[]) ORDER BY id FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM activos.componente WHERE id = ANY(${items.componentIds}::uuid[]) ORDER BY id FOR UPDATE`;
}

// En tránsito: EN_TRANSITO; recibidos: un equipo vuelve a EN_ALMACEN y una pieza a SUELTO.
export async function moveItems(
  tx: Tx,
  items: TransferItems,
  leg: Leg,
): Promise<void> {
  await tx.assetMovement.createMany({
    data: [
      ...items.assetIds.map((assetId) => ({ ...leg, assetId })),
      ...items.componentIds.map((componentId) => ({ ...leg, componentId })),
    ],
  });
  const arriving = leg.kind === "TRASPASO_RECEPCION";
  await tx.asset.updateMany({
    where: { id: { in: items.assetIds } },
    data: {
      status: arriving ? "EN_ALMACEN" : "EN_TRANSITO",
      warehouseId: leg.toWarehouseId,
    },
  });
  await tx.assetComponent.updateMany({
    where: { id: { in: items.componentIds } },
    data: {
      status: arriving ? "SUELTO" : "EN_TRANSITO",
      warehouseId: leg.toWarehouseId,
    },
  });
}
