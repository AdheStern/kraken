// src/server/assets/move-holding.ts
// Mueve una cantidad de un accesorio (cables, mouse…) entre almacenes y personas: su movimiento en el libro y las
// existencias de origen y destino en la misma transacción, nunca negativas (AGENTS.md §2.12, regla 6).
import type { Prisma } from "@/generated/prisma/client";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";

export type Holder = { kind: "WAREHOUSE" | "PERSON"; id: string };

export type HoldingMove = {
  operationId: string;
  kind: "ALTA" | "ASIGNACION" | "DEVOLUCION";
  categoryId: string;
  quantity: number;
  // null: entra desde fuera (alta).
  from: Holder | null;
  to: Holder;
};

export async function moveHolding(tx: Tx, move: HoldingMove): Promise<void> {
  const holders = [move.from, move.to].filter((h): h is Holder => h !== null);
  const ids = [];
  for (const holder of holders)
    ids.push(await ensureHolding(tx, move.categoryId, holder));
  // TRAMPA: bloquear en orden de id evita el abrazo mortal entre dos movimientos cruzados.
  await tx.$queryRaw`SELECT id FROM activos.existencia WHERE id = ANY(${[...ids].sort()}::uuid[]) ORDER BY id FOR UPDATE`;
  const [fromId, toId] = move.from ? ids : [null, ids[0]];
  if (fromId) {
    const source = await tx.assetHolding.findUniqueOrThrow({
      where: { id: fromId },
    });
    if (source.quantity < move.quantity)
      throw new AssetRuleError(
        "INVALID_STATE",
        `Solo hay ${source.quantity} en el origen; no alcanza para ${move.quantity}.`,
      );
    await tx.assetHolding.update({
      where: { id: fromId },
      data: { quantity: { decrement: move.quantity } },
    });
  }
  await tx.assetHolding.update({
    where: { id: toId },
    data: { quantity: { increment: move.quantity } },
  });
  await tx.assetMovement.create({
    data: {
      operationId: move.operationId,
      kind: move.kind,
      categoryId: move.categoryId,
      quantity: move.quantity,
      ...side("from", move.from),
      ...side("to", move.to),
    },
  });
}

async function ensureHolding(
  tx: Tx,
  categoryId: string,
  holder: Holder,
): Promise<string> {
  const where: Prisma.AssetHoldingWhereInput =
    holder.kind === "WAREHOUSE"
      ? { categoryId, warehouseId: holder.id }
      : { categoryId, custodianId: holder.id };
  const found = await tx.assetHolding.findFirst({
    where,
    select: { id: true },
  });
  if (found) return found.id;
  if (holder.kind === "WAREHOUSE")
    await tx.$executeRaw`INSERT INTO activos.existencia (id, categoria_id, almacen_id, cantidad, actualizado_en)
      VALUES (gen_random_uuid(), ${categoryId}::uuid, ${holder.id}::uuid, 0, now())
      ON CONFLICT (categoria_id, almacen_id) WHERE almacen_id IS NOT NULL DO NOTHING`;
  else
    await tx.$executeRaw`INSERT INTO activos.existencia (id, categoria_id, custodio_id, cantidad, actualizado_en)
      VALUES (gen_random_uuid(), ${categoryId}::uuid, ${holder.id}, 0, now())
      ON CONFLICT (categoria_id, custodio_id) WHERE custodio_id IS NOT NULL DO NOTHING`;
  const created = await tx.assetHolding.findFirstOrThrow({
    where,
    select: { id: true },
  });
  return created.id;
}

function side(prefix: "from" | "to", holder: Holder | null) {
  if (!holder) return {};
  return holder.kind === "WAREHOUSE"
    ? { [`${prefix}WarehouseId`]: holder.id }
    : { [`${prefix}CustodianId`]: holder.id };
}
