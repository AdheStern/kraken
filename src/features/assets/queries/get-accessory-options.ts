// src/features/assets/queries/get-accessory-options.ts
// Opciones para mover accesorios por cantidad: categorías por cantidad, almacenes (sin TRANSITO) y el personal
// activo de DIMA (AGENTS.md §2.12). Solo para TI.
import { prisma } from "@/server/db";
import type { AccessoryOptions } from "../types";
import { getAssignmentOptions } from "./get-assignment-options";

export async function getAccessoryOptions(): Promise<AccessoryOptions> {
  const [categories, warehouses, { people }] = await Promise.all([
    prisma.assetCategory.findMany({
      where: { isActive: true, tracking: "CANTIDAD" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.assetWarehouse.findMany({
      where: { isActive: true, kind: { not: "TRANSITO" } },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    getAssignmentOptions(),
  ]);
  return {
    categories: categories.map((c) => ({ id: c.id, label: c.name })),
    warehouses: warehouses.map((w) => ({ id: w.id, label: w.name })),
    people,
  };
}
