// src/features/assets/queries/get-workshop-board.ts
// Mesa de taller: los equipos elegidos con sus ranuras y piezas, las piezas sueltas de un almacén y las opciones
// para elegir (AGENTS.md §2.12). Solo TI, que ve todos los activos (scopeAssetQuery devuelve todo).
import { toSizeLabel } from "@/domain/assets/to-configuration-summary";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { BoardPiece, WorkshopBoard } from "../types";

const PIECE = {
  id: true,
  model: true,
  capacityGb: true,
  serial: true,
  componentType: { select: { code: true, name: true } },
} as const;

export async function getWorkshopBoard(
  user: SessionUser,
  assetIds: string[],
  warehouseId: string | null,
): Promise<WorkshopBoard> {
  const scope = scopeAssetQuery(user);
  const [assets, pieces, options, warehouses] = await Promise.all([
    prisma.asset.findMany({
      where: {
        AND: [scope, { id: { in: assetIds } }, { status: { not: "BAJA" } }],
      },
      include: {
        brand: { select: { name: true } },
        category: { include: { slots: { include: { componentType: true } } } },
        custodian: { select: { user: { select: { name: true } } } },
        warehouse: { select: { name: true } },
        components: { select: PIECE },
      },
    }),
    warehouseId
      ? prisma.assetComponent.findMany({
          where: { warehouseId, status: "SUELTO" },
          select: PIECE,
        })
      : Promise.resolve([]),
    prisma.asset.findMany({
      where: {
        AND: [
          scope,
          { status: { not: "BAJA" } },
          { category: { slots: { some: {} } } },
        ],
      },
      select: {
        id: true,
        tag: true,
        brand: { select: { name: true } },
        model: true,
        custodian: { select: { user: { select: { name: true } } } },
      },
      orderBy: { tag: "asc" },
    }),
    prisma.assetWarehouse.findMany({
      where: { isActive: true, kind: { not: "TRANSITO" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    assets: assetIds.flatMap((id) => {
      const a = assets.find((x) => x.id === id);
      if (!a) return [];
      return [
        {
          id: a.id,
          tag: a.tag,
          title: [a.category.name, a.brand?.name, a.model]
            .filter(Boolean)
            .join(" "),
          holder: a.custodian?.user.name ?? a.warehouse?.name ?? "—",
          slots: a.category.slots.map((s) => ({
            typeCode: s.componentType.code,
            typeName: s.componentType.name,
            maxCount: s.maxCount,
          })),
          pieces: a.components.map(toBoardPiece),
        },
      ];
    }),
    tray: warehouseId
      ? { warehouseId, pieces: pieces.map(toBoardPiece) }
      : null,
    assetOptions: options.map((o) => ({
      id: o.id,
      label: `${o.tag} · ${[o.brand?.name, o.model].filter(Boolean).join(" ")}`,
      hint: o.custodian?.user.name,
    })),
    warehouseOptions: warehouses.map((w) => ({ id: w.id, label: w.name })),
  };
}

function toBoardPiece(c: {
  id: string;
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
  componentType: { code: string; name: string };
}): BoardPiece {
  return {
    id: c.id,
    typeCode: c.componentType.code,
    typeName: c.componentType.name,
    model: c.model,
    capacityGb: c.capacityGb,
    serial: c.serial,
    value: c.capacityGb ? toSizeLabel(c.capacityGb) : (c.model ?? "Sin modelo"),
  };
}
