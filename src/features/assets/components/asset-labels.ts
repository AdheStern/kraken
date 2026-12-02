// src/features/assets/components/asset-labels.ts
// Textos de los estados de un activo para la interfaz (AGENTS.md §2.12, §8).
import type { AssetStatusLabel } from "../types";

export const ASSET_STATUS_LABELS: Record<AssetStatusLabel, string> = {
  EN_ALMACEN: "En almacén",
  ASIGNADO: "Asignado",
  EN_TRANSITO: "En tránsito",
  EN_REPARACION: "En reparación",
  BAJA: "De baja",
};
