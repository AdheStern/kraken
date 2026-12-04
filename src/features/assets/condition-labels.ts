// src/features/assets/condition-labels.ts
// Textos de la condición física de un equipo o pieza para la interfaz y el historial (AGENTS.md §2.12).
import type { AssetCondition } from "@/domain/assets/asset-condition";

export const CONDITION_LABELS: Record<AssetCondition, string> = {
  BUENO: "Buen estado",
  DANO_LEVE: "Daño leve",
  DANO_MODERADO: "Daño moderado",
  DANO_GRAVE: "Daño grave",
  INOPERATIVO: "Inoperativo",
};
