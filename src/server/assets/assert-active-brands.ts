// src/server/assets/assert-active-brands.ts
// Las marcas de activos y piezas salen del catálogo de tecnologías (AGENTS.md §2.12, decisión 2026-12-04): cada una
// debe existir y estar activa. El catálogo lo gestiona solo el administrador del sistema (§2.9).
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";

export async function assertActiveBrands(
  tx: Tx,
  brandIds: readonly (string | null)[],
): Promise<void> {
  const ids = [...new Set(brandIds.filter((id): id is string => !!id))];
  if (ids.length === 0) return;
  const found = await tx.technology.count({
    where: { id: { in: ids }, isActive: true },
  });
  if (found !== ids.length)
    throw new AssetRuleError(
      "VALIDATION",
      "Una de las marcas no está en el catálogo de tecnologías o está de baja.",
    );
}
