// src/features/assets/queries/get-asset-form-options.ts
// Opciones del alta de un activo: categorías con etiqueta y sus ranuras, ciudades con almacén general y marcas del
// catálogo de tecnologías (AGENTS.md §2.12). Catálogos sin datos sensibles.
import { pieceTypeRank } from "@/domain/assets/piece-type-rank";
import { prisma } from "@/server/db";
import type { AssetFormOptions } from "../types";

export async function getAssetFormOptions(): Promise<AssetFormOptions> {
  const [categories, warehouses, brands] = await Promise.all([
    prisma.assetCategory.findMany({
      where: { isActive: true, tracking: "UNIDAD" },
      orderBy: { name: "asc" },
      include: {
        slots: {
          where: { componentType: { isActive: true } },
          include: { componentType: true },
          orderBy: { componentType: { name: "asc" } },
        },
      },
    }),
    prisma.assetWarehouse.findMany({
      where: { kind: "GENERAL", isActive: true },
      select: { city: { select: { id: true, name: true } } },
    }),
    prisma.technology.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return {
    categories: categories.map((category) => ({
      id: category.id,
      label: category.name,
      hasItProfile: category.hasItProfile,
      hasCapacity: category.hasCapacity,
      slots: [...category.slots]
        .sort(
          (a, b) =>
            pieceTypeRank(a.componentType.code) -
            pieceTypeRank(b.componentType.code),
        )
        .map((slot) => ({
          componentTypeId: slot.componentTypeId,
          typeCode: slot.componentType.code,
          typeName: slot.componentType.name,
          hasCapacity: slot.componentType.hasCapacity,
          maxCount: slot.maxCount,
        })),
    })),
    cities: warehouses
      .flatMap((w) => (w.city ? [{ id: w.city.id, label: w.city.name }] : []))
      .sort((a, b) => a.label.localeCompare(b.label, "es")),
    brands: brands.map((b) => ({ id: b.id, label: b.name })),
  };
}
