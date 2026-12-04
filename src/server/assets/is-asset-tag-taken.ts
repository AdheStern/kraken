// src/server/assets/is-asset-tag-taken.ts
// Una etiqueta está tomada si la tiene un activo o la tuvo antes de un cambio de etiqueta (AGENTS.md §2.12: una
// etiqueta no se reutiliza). La usan el cambio a mano y el correlativo automático, que la salta.
import type { Tx } from "@/server/db";

export async function isAssetTagTaken(tx: Tx, tag: string): Promise<boolean> {
  const [current, previous] = await Promise.all([
    tx.asset.findUnique({ where: { tag }, select: { id: true } }),
    tx.assetMovement.findFirst({
      where: { kind: "CAMBIO_ETIQUETA", tagBefore: tag },
      select: { id: true },
    }),
  ]);
  return current !== null || previous !== null;
}
