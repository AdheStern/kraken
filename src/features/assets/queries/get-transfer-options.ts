// src/features/assets/queries/get-transfer-options.ts
// Opciones para armar un traspaso: almacenes de activos (sin TRANSITO) y lo que hay en cada uno, equipos en almacén
// y piezas sueltas (AGENTS.md §2.12). Solo para TI, que ve todos los activos.
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import { prisma } from "@/server/db";
import type { TransferOptions } from "../types";

export async function getTransferOptions(): Promise<TransferOptions> {
  const [warehouses, assets, pieces] = await Promise.all([
    prisma.assetWarehouse.findMany({
      where: { isActive: true, kind: { not: "TRANSITO" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.asset.findMany({
      where: { status: "EN_ALMACEN" },
      select: {
        id: true,
        tag: true,
        brand: { select: { name: true } },
        model: true,
        warehouseId: true,
      },
      orderBy: { tag: "asc" },
    }),
    prisma.assetComponent.findMany({
      where: { status: "SUELTO" },
      select: {
        id: true,
        model: true,
        capacityGb: true,
        serial: true,
        warehouseId: true,
        componentType: { select: { name: true } },
      },
    }),
  ]);
  return {
    warehouses: warehouses.map((w) => ({ id: w.id, label: w.name })),
    items: [
      ...assets.map((a) => ({
        id: a.id,
        kind: "ASSET" as const,
        warehouseId: a.warehouseId ?? "",
        label: [a.tag, a.brand?.name, a.model].filter(Boolean).join(" "),
      })),
      ...pieces.map((p) => ({
        id: p.id,
        kind: "COMPONENT" as const,
        warehouseId: p.warehouseId ?? "",
        label: [
          p.componentType.name,
          p.capacityGb ? toSizeLabel(p.capacityGb) : p.model,
          p.serial ? `S/N ${p.serial}` : null,
        ]
          .filter(Boolean)
          .join(" "),
      })),
    ],
  };
}
