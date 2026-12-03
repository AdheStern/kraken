// src/server/assets/register-accessory-move.ts
// Ingreso al almacén, entrega a una persona o devolución de un accesorio por cantidad (AGENTS.md §2.12): una
// operación con su movimiento, validando la categoría, el almacén y la persona.
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { moveHolding } from "./move-holding";

export type AccessoryMoveData = {
  kind: "ALTA" | "ASIGNACION" | "DEVOLUCION";
  categoryId: string;
  quantity: number;
  warehouseId: string;
  // La persona que recibe o devuelve; el ingreso no la lleva.
  personId: string | null;
  reason: string | null;
};

export async function registerAccessoryMove(
  tx: Tx,
  actorId: string,
  data: AccessoryMoveData,
): Promise<{ operationId: string }> {
  await checkInputs(tx, data);
  const operation = await tx.assetOperation.create({
    data: { kind: data.kind, actorId, reason: data.reason },
  });
  const warehouse = { kind: "WAREHOUSE" as const, id: data.warehouseId };
  const person = data.personId
    ? { kind: "PERSON" as const, id: data.personId }
    : null;
  await moveHolding(tx, {
    operationId: operation.id,
    kind: data.kind,
    categoryId: data.categoryId,
    quantity: data.quantity,
    from:
      data.kind === "ALTA"
        ? null
        : data.kind === "ASIGNACION"
          ? warehouse
          : person,
    to: data.kind === "DEVOLUCION" ? warehouse : (person ?? warehouse),
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.operacion",
    entityId: operation.id,
    action: `ACCESORIO_${data.kind}`,
    after: data,
  });
  return { operationId: operation.id };
}

async function checkInputs(tx: Tx, data: AccessoryMoveData): Promise<void> {
  const category = await tx.assetCategory.findUnique({
    where: { id: data.categoryId },
  });
  if (!category?.isActive || category.tracking !== "CANTIDAD")
    throw new AssetRuleError(
      "VALIDATION",
      "Elige un accesorio que se lleve por cantidad.",
    );
  const warehouse = await tx.assetWarehouse.findUnique({
    where: { id: data.warehouseId },
  });
  if (!warehouse?.isActive || warehouse.kind === "TRANSITO")
    throw new AssetRuleError(
      "VALIDATION",
      "Elige un almacén de activos activo.",
    );
  if (data.kind === "ALTA") return;
  const person = data.personId
    ? await tx.userProfile.findUnique({
        where: { userId: data.personId },
        select: { isActive: true, customerId: true },
      })
    : null;
  // REGLA: los activos son del personal de DIMA; una cuenta del portal de clientes nunca los recibe (§2.11).
  if (!person?.isActive || person.customerId)
    throw new AssetRuleError(
      "VALIDATION",
      "Elige a una persona activa del personal de DIMA.",
    );
}
