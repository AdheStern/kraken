// src/server/assets/lock-asset.ts
// Bloquea la fila de un activo hasta el fin de la transacción y lo devuelve con su lugar actual
// (AGENTS.md §2.12, regla 6: el lugar es caché del libro y no se cambia en paralelo).
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";

export async function lockAsset(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM activos.activo WHERE id = ${id}::uuid FOR UPDATE`;
  const asset = await tx.asset.findUnique({
    where: { id },
    include: {
      brand: { select: { name: true } },
      warehouse: {
        select: { id: true, name: true, kind: true, isActive: true },
      },
      custodian: {
        select: {
          userId: true,
          cityId: true,
          user: { select: { name: true } },
        },
      },
      category: { select: { name: true, tracking: true } },
    },
  });
  if (!asset)
    throw new AssetRuleError(
      "NOT_FOUND",
      "El equipo ya no existe; vuelve a cargar la pantalla.",
    );
  return asset;
}

export type LockedAsset = Awaited<ReturnType<typeof lockAsset>>;
