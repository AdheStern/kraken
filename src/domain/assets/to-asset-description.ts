// src/domain/assets/to-asset-description.ts
// Descripción corta de un activo: marca, modelo y, si su tipo la lleva, la capacidad («Kingston DataTraveler ·
// 64 GB»). La usan el listado, la ficha y el acta (AGENTS.md §2.12).
import { toSizeLabel } from "./to-configuration-summary";

export type DescribedAsset = {
  brand: { name: string } | null;
  model: string | null;
  capacityGb: number | null;
};

export function toAssetDescription(asset: DescribedAsset): string {
  const name = [asset.brand?.name, asset.model].filter(Boolean).join(" ");
  const size = asset.capacityGb ? toSizeLabel(asset.capacityGb) : null;
  return [name, size].filter(Boolean).join(" · ");
}
