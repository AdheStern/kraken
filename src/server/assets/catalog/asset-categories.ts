// src/server/assets/catalog/asset-categories.ts
// Tipos de equipo y de pieza (AGENTS.md §2.12, decisión 2026-12-03): los edita TI. Una categoría con equipos o
// existencias no cambia entre etiqueta y cantidad, y una ranura no baja de lo que ya tiene instalado algún equipo.
import { findSlotOverflows } from "@/domain/assets/find-slot-overflows";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "../asset-errors";

export type AssetCategoryData = {
  id: string | null;
  name: string;
  tracking: "UNIDAD" | "CANTIDAD";
  hasItProfile: boolean;
  hasCapacity: boolean;
  isActive: boolean;
  slots: { componentTypeId: string; maxCount: number }[];
};

export async function upsertAssetCategory(
  tx: Tx,
  actorId: string,
  data: AssetCategoryData,
): Promise<{ id: string }> {
  const slots = data.tracking === "CANTIDAD" ? [] : data.slots;
  const current = data.id
    ? await tx.assetCategory.findUnique({ where: { id: data.id } })
    : null;
  if (current)
    await checkChange(
      tx,
      current.id,
      current.tracking !== data.tracking,
      slots,
    );
  const saved = current
    ? await tx.assetCategory.update({
        where: { id: current.id },
        data: {
          name: data.name,
          tracking: data.tracking,
          hasItProfile: data.hasItProfile,
          hasCapacity: data.hasCapacity,
          isActive: data.isActive,
        },
      })
    : await tx.assetCategory.create({
        data: {
          name: data.name,
          tracking: data.tracking,
          hasItProfile: data.hasItProfile,
          hasCapacity: data.hasCapacity,
        },
      });
  await tx.assetCategorySlot.deleteMany({ where: { categoryId: saved.id } });
  await tx.assetCategorySlot.createMany({
    data: slots.map((s) => ({ ...s, categoryId: saved.id })),
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.categoria",
    entityId: saved.id,
    action: current ? "EDITAR" : "CREAR",
    after: { ...data, slots },
  });
  return { id: saved.id };
}

async function checkChange(
  tx: Tx,
  categoryId: string,
  trackingChanged: boolean,
  slots: AssetCategoryData["slots"],
): Promise<void> {
  const [assets, holdings] = await Promise.all([
    tx.asset.findMany({
      where: { categoryId, status: { not: "BAJA" } },
      select: {
        tag: true,
        components: {
          select: {
            componentType: { select: { id: true, code: true, name: true } },
          },
        },
      },
    }),
    tx.assetHolding.count({ where: { categoryId, quantity: { gt: 0 } } }),
  ]);
  if (trackingChanged && assets.length + holdings > 0)
    throw new AssetRuleError(
      "INVALID_STATE",
      "Ya hay equipos o existencias de este tipo; no cambia entre etiqueta y cantidad.",
    );
  const types = await tx.componentType.findMany({
    where: { id: { in: slots.map((s) => s.componentTypeId) } },
  });
  const max = Object.fromEntries(
    slots.map((s) => [
      types.find((t) => t.id === s.componentTypeId)?.code ?? "",
      s.maxCount,
    ]),
  );
  const errors = assets.flatMap((asset) =>
    findSlotOverflows(
      asset.tag,
      max,
      asset.components.map((c) => ({
        typeCode: c.componentType.code,
        typeName: c.componentType.name,
      })),
    ),
  );
  if (errors.length > 0)
    throw new AssetRuleError(
      "INVALID_STATE",
      `Hay equipos con más piezas de las que dejarías: ${errors.slice(0, 3).join(" ")}`,
    );
}

export async function upsertComponentType(
  tx: Tx,
  actorId: string,
  data: { id: string | null; code: string; name: string; hasCapacity: boolean },
): Promise<{ id: string }> {
  const saved = data.id
    ? await tx.componentType.update({
        where: { id: data.id },
        data: { name: data.name, hasCapacity: data.hasCapacity },
      })
    : await tx.componentType.create({
        data: {
          code: data.code,
          name: data.name,
          hasCapacity: data.hasCapacity,
        },
      });
  await recordAudit(tx, {
    actorId,
    entity: "activos.tipo_componente",
    entityId: saved.id,
    action: data.id ? "EDITAR" : "CREAR",
    after: data,
  });
  return { id: saved.id };
}
