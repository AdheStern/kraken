// src/features/assets/types.ts
// Tipos de presentación del inventario de activos (AGENTS.md §2.12); nunca entidades Prisma completas.

export type AssetStatusLabel =
  | "EN_ALMACEN"
  | "ASIGNADO"
  | "EN_TRANSITO"
  | "EN_REPARACION"
  | "BAJA";

export type AssetListRow = {
  id: string;
  tag: string;
  categoryName: string;
  description: string;
  configuration: string;
  status: AssetStatusLabel;
  // Almacén o persona que lo tiene.
  placeLabel: string;
  isDomainJoined: boolean | null;
};

export type SlotOption = {
  componentTypeId: string;
  typeName: string;
  hasCapacity: boolean;
  maxCount: number;
};

export type AssetCategoryOption = {
  id: string;
  label: string;
  hasItProfile: boolean;
  slots: SlotOption[];
};

export type AssetFormOptions = {
  categories: AssetCategoryOption[];
  // Ciudades con almacén general de activos activo.
  cities: { id: string; label: string }[];
};
