// src/server/assets/catalog/asset-warehouses.ts
// Almacenes de activos (AGENTS.md §2.12): los crea, renombra y da de baja el administrador del sistema. Uno general
// activo por ciudad (índice parcial); no se da de baja uno que guarda equipos, piezas o accesorios.
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "../asset-errors";

export type AssetWarehouseData = {
  id: string | null;
  code: string;
  name: string;
  kind: "GENERAL" | "REPARACION";
  cityId: string | null;
};

export async function upsertAssetWarehouse(
  tx: Tx,
  actorId: string,
  data: AssetWarehouseData,
): Promise<{ id: string }> {
  if (data.kind === "GENERAL" && !data.cityId)
    throw new AssetRuleError(
      "VALIDATION",
      "Un almacén general necesita su ciudad.",
    );
  const current = data.id
    ? await tx.assetWarehouse.findUnique({ where: { id: data.id } })
    : null;
  if (current?.kind === "TRANSITO")
    throw new AssetRuleError(
      "VALIDATION",
      "El almacén de tránsito no se edita.",
    );
  const saved = current
    ? await tx.assetWarehouse.update({
        where: { id: current.id },
        data: { name: data.name, cityId: data.cityId },
      })
    : await tx.assetWarehouse.create({
        data: {
          code: data.code,
          name: data.name,
          kind: data.kind,
          cityId: data.cityId,
        },
      });
  await recordAudit(tx, {
    actorId,
    entity: "activos.almacen",
    entityId: saved.id,
    action: current ? "EDITAR" : "CREAR",
    before: current
      ? { name: current.name, cityId: current.cityId }
      : undefined,
    after: data,
  });
  return { id: saved.id };
}

export async function setAssetWarehouseActive(
  tx: Tx,
  actorId: string,
  id: string,
  isActive: boolean,
): Promise<void> {
  const warehouse = await tx.assetWarehouse.findUniqueOrThrow({
    where: { id },
  });
  if (warehouse.kind === "TRANSITO")
    throw new AssetRuleError(
      "VALIDATION",
      "El almacén de tránsito no se da de baja.",
    );
  if (!isActive) {
    const [assets, pieces, holdings] = await Promise.all([
      tx.asset.count({ where: { warehouseId: id, status: { not: "BAJA" } } }),
      tx.assetComponent.count({ where: { warehouseId: id, status: "SUELTO" } }),
      tx.assetHolding.count({
        where: { warehouseId: id, quantity: { gt: 0 } },
      }),
    ]);
    if (assets + pieces + holdings > 0)
      throw new AssetRuleError(
        "INVALID_STATE",
        `${warehouse.name} todavía guarda ${assets} equipos, ${pieces} piezas y ${holdings} accesorios; trasládalos antes.`,
      );
  }
  await tx.assetWarehouse.update({ where: { id }, data: { isActive } });
  await recordAudit(tx, {
    actorId,
    entity: "activos.almacen",
    entityId: id,
    action: isActive ? "REACTIVAR" : "BAJA",
    after: { isActive },
  });
}
