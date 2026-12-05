// src/server/assets/register-asset.ts
// Alta de un activo con etiqueta en el almacén general de su ciudad, con su ficha de TI y sus piezas: una
// operación ALTA con un movimiento por el activo y uno por cada pieza (AGENTS.md §2.12, regla 6).
import { findSlotOverflows } from "@/domain/assets/find-slot-overflows";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { allocateAssetTag } from "./allocate-asset-tag";
import { assertActiveBrands } from "./assert-active-brands";
import { assertSerialFree } from "./assert-serial-free";
import { AssetRuleError } from "./asset-errors";

export type NewAssetPiece = {
  componentTypeId: string;
  brandId: string | null;
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
};

export type NewAsset = {
  categoryId: string;
  cityId: string;
  brandId: string | null;
  model: string | null;
  serial: string | null;
  capacityGb?: number | null;
  purchasedOn: string | null;
  warrantyUntil: string | null;
  itProfile?: {
    hostname: string | null;
    operatingSystem: string | null;
    osVersion: string | null;
    isDomainJoined: boolean | null;
    domain: string | null;
    isDiskEncrypted: boolean | null;
    antivirus: string | null;
    notes: string | null;
  };
  components: NewAssetPiece[];
};

export async function registerAsset(
  tx: Tx,
  actorId: string,
  data: NewAsset,
): Promise<{ id: string; tag: string }> {
  const category = await loadCategory(tx, data.categoryId);
  const warehouse = await tx.assetWarehouse.findFirst({
    where: { cityId: data.cityId, kind: "GENERAL", isActive: true },
    include: { city: true },
  });
  if (!warehouse?.city)
    throw new AssetRuleError(
      "INVALID_STATE",
      "La ciudad no tiene un almacén general de activos activo.",
    );
  await checkPieces(tx, category, data.components);
  await assertSerialFree(tx, data.serial);
  await assertActiveBrands(tx, [
    data.brandId,
    ...data.components.map((p) => p.brandId),
  ]);
  const tag = await allocateAssetTag(tx);
  const profile = category.hasItProfile ? (data.itProfile ?? {}) : {};
  const asset = await tx.asset.create({
    data: {
      tag,
      categoryId: category.id,
      brandId: data.brandId,
      model: data.model,
      serial: data.serial,
      capacityGb: category.hasCapacity ? (data.capacityGb ?? null) : null,
      status: "EN_ALMACEN",
      warehouseId: warehouse.id,
      purchasedOn: toDate(data.purchasedOn),
      warrantyUntil: toDate(data.warrantyUntil),
      ...profile,
    },
  });
  await recordAlta(tx, actorId, asset.id, warehouse.id, data.components);
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "CREAR",
    after: { tag, categoryId: category.id, pieces: data.components.length },
  });
  return { id: asset.id, tag };
}

type CategoryWithSlots = Awaited<ReturnType<typeof loadCategory>>;

async function loadCategory(tx: Tx, id: string) {
  const category = await tx.assetCategory.findUnique({
    where: { id },
    include: { slots: { include: { componentType: true } } },
  });
  if (!category?.isActive)
    throw new AssetRuleError("VALIDATION", "Elige una categoría activa.");
  if (category.tracking !== "UNIDAD")
    throw new AssetRuleError(
      "VALIDATION",
      `«${category.name}» se lleva por cantidad, sin etiqueta.`,
    );
  return category;
}

async function checkPieces(
  tx: Tx,
  category: CategoryWithSlots,
  pieces: readonly NewAssetPiece[],
): Promise<void> {
  if (pieces.length === 0) return;
  const types = await tx.componentType.findMany({
    where: { id: { in: pieces.map((p) => p.componentTypeId) }, isActive: true },
  });
  const byId = new Map(types.map((t) => [t.id, t]));
  if (pieces.some((p) => !byId.has(p.componentTypeId)))
    throw new AssetRuleError(
      "VALIDATION",
      "Uno de los tipos de pieza no existe o está de baja.",
    );
  const slots = Object.fromEntries(
    category.slots.map((s) => [s.componentType.code, s.maxCount]),
  );
  const errors = findSlotOverflows(
    category.name,
    slots,
    pieces.map((p) => {
      const type = byId.get(p.componentTypeId);
      return { typeCode: type?.code ?? "", typeName: type?.name ?? "" };
    }),
  );
  if (errors.length > 0)
    throw new AssetRuleError("VALIDATION", errors.join(" "));
}

async function recordAlta(
  tx: Tx,
  actorId: string,
  assetId: string,
  warehouseId: string,
  pieces: readonly NewAssetPiece[],
): Promise<void> {
  const operation = await tx.assetOperation.create({
    data: { kind: "ALTA", actorId },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "ALTA",
      assetId,
      toWarehouseId: warehouseId,
    },
  });
  for (const piece of pieces) {
    const component = await tx.assetComponent.create({
      data: { ...piece, status: "INSTALADO", assetId },
    });
    await tx.assetMovement.create({
      data: {
        operationId: operation.id,
        kind: "ALTA",
        componentId: component.id,
        toAssetId: assetId,
      },
    });
  }
}

function toDate(value: string | null): Date | null {
  return value ? new Date(`${value}T00:00:00Z`) : null;
}
