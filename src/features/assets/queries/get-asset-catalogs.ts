// src/features/assets/queries/get-asset-catalogs.ts
// Catálogos del inventario de activos para sus pantallas de administración (AGENTS.md §2.12): almacenes con su
// ciudad, tipos de equipo con sus ranuras y tipos de pieza. Sin datos sensibles.
import { pieceTypeRank } from "@/domain/assets/piece-type-rank";
import { prisma } from "@/server/db";
import type { AssetCatalogs } from "../types";

export async function getAssetCatalogs(): Promise<AssetCatalogs> {
  const [warehouses, cities, categories, types] = await Promise.all([
    prisma.assetWarehouse.findMany({
      include: { city: { select: { name: true } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    prisma.city.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.assetCategory.findMany({
      include: { slots: true, _count: { select: { assets: true } } },
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
    }),
    prisma.componentType.findMany({ orderBy: { name: "asc" } }),
  ]);
  return {
    warehouses: warehouses.map((w) => ({
      id: w.id,
      code: w.code,
      name: w.name,
      kind: w.kind,
      cityId: w.cityId,
      cityName: w.city?.name ?? null,
      isActive: w.isActive,
    })),
    cities: cities.map((c) => ({ id: c.id, label: c.name })),
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      tracking: c.tracking,
      hasItProfile: c.hasItProfile,
      hasCapacity: c.hasCapacity,
      isActive: c.isActive,
      assetCount: c._count.assets,
      slots: c.slots.map((s) => ({
        componentTypeId: s.componentTypeId,
        maxCount: s.maxCount,
      })),
    })),
    componentTypes: [...types]
      .sort(
        (a, b) =>
          pieceTypeRank(a.code) - pieceTypeRank(b.code) ||
          a.name.localeCompare(b.name, "es"),
      )
      .map((t) => ({
        id: t.id,
        code: t.code,
        name: t.name,
        hasCapacity: t.hasCapacity,
      })),
  };
}
