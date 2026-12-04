// src/domain/assets/asset-condition.ts
// Condición física de un activo con etiqueta o una pieza, aparte de su ubicación (AGENTS.md §2.12, decisión
// 2026-12-04): qué valores hay, cuáles se entregan y cuáles piden advertencia al entregar.

export const ASSET_CONDITIONS = [
  "BUENO",
  "DANO_LEVE",
  "DANO_MODERADO",
  "DANO_GRAVE",
  "INOPERATIVO",
] as const;

export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

// REGLA: un equipo inoperativo no se entrega (§2.12).
export function canDeliverCondition(condition: AssetCondition): boolean {
  return condition !== "INOPERATIVO";
}

// REGLA: uno con daño grave se entrega, pero quien entrega lo ve antes de confirmar (§2.12).
export function needsDeliveryWarning(condition: AssetCondition): boolean {
  return condition === "DANO_GRAVE";
}
