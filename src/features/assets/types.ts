// src/features/assets/types.ts
// Tipos de presentación del inventario de activos (AGENTS.md §2.12); nunca entidades Prisma completas.
import type { AssetCondition } from "@/domain/assets/asset-condition";
import type { HardwareComparison } from "@/domain/assets/compare-reported-hardware";
import type { DefenderHealth } from "@/domain/assets/device-sync/defender-health";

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
  condition: AssetCondition;
  // Nombre del equipo (el de Intune o Entra si está enlazado); null si no tiene.
  hostname: string | null;
  // Almacén o persona que lo tiene.
  placeLabel: string;
  isDomainJoined: boolean | null;
};

export type SlotOption = {
  componentTypeId: string;
  typeCode: string;
  typeName: string;
  hasCapacity: boolean;
  maxCount: number;
};

export type AssetCategoryOption = {
  id: string;
  label: string;
  hasItProfile: boolean;
  hasCapacity: boolean;
  slots: SlotOption[];
};

export type AssetFormOptions = {
  categories: AssetCategoryOption[];
  // Ciudades con almacén general de activos activo.
  cities: { id: string; label: string }[];
  // Marcas: el catálogo de tecnologías activas (decisión 2026-12-04).
  brands: { id: string; label: string }[];
};

export type AnatomySlot = {
  key: string;
  typeCode: string;
  typeName: string;
  piece: { id: string; label: string; serial: string | null } | null;
};

export type ItProfileView = {
  hostname: string | null;
  operatingSystem: string | null;
  osVersion: string | null;
  isDomainJoined: boolean | null;
  domain: string | null;
  isDiskEncrypted: boolean | null;
  antivirus: string | null;
  notes: string | null;
};

// De dónde sale la ficha de TI (§2.12); los tiempos ya vienen como «hace 3 horas».
export type ItSyncView = {
  source: "MANUAL" | "INTUNE" | "ENTRA";
  readAgo: string | null;
  isCompliant: boolean | null;
  lastSeenAgo: string | null;
  // Lo que Intune reporta del equipo frente a sus piezas registradas (§2.12); null si no lo reporta.
  hardware: {
    manufacturer: string | null;
    model: string | null;
    comparison: HardwareComparison;
  } | null;
  // Semáforo de Defender que reporta Intune (§2.12); null si no lo reporta.
  defender: (DefenderHealth & { lastScanAgo: string | null }) | null;
};

export type TimelineEvent = {
  id: string;
  operationId: string;
  at: string;
  kind: string;
  componentId: string | null;
  title: string;
  detail: string | null;
  actorName: string;
  reason: string | null;
};

export type AssetDetail = {
  id: string;
  tag: string;
  categoryName: string;
  description: string;
  serial: string | null;
  status: AssetStatusLabel;
  condition: AssetCondition;
  placeLabel: string;
  isAssigned: boolean;
  custodianId: string | null;
  custodianCityId: string | null;
  // La persona confirmó que lo recibió (§2.12); sin custodio no aplica.
  isReceiptConfirmed: boolean;
  configuration: string;
  purchasedOn: string | null;
  warrantyUntil: string | null;
  // Solo para quien ve costos de compra (regla 12); null para el resto.
  purchaseCostUsd: string | null;
  itProfile: ItProfileView | null;
  itSync: ItSyncView | null;
  slots: AnatomySlot[];
  timeline: TimelineEvent[];
};

export type AssignmentOptions = {
  people: { id: string; label: string; hint?: string; image: string | null }[];
  // Almacenes generales activos; el de la ciudad de la persona va primero al devolver.
  warehouses: { id: string; label: string; cityId: string | null }[];
};

export type BoardPiece = {
  id: string;
  typeCode: string;
  typeName: string;
  model: string | null;
  capacityGb: number | null;
  serial: string | null;
  // Lo que se lee en la pieza: capacidad en RAM y disco, modelo en el resto.
  value: string;
};

export type BoardAsset = {
  id: string;
  tag: string;
  title: string;
  holder: string;
  slots: { typeCode: string; typeName: string; maxCount: number }[];
  pieces: BoardPiece[];
};

export type WorkshopBoard = {
  assets: BoardAsset[];
  tray: { warehouseId: string; pieces: BoardPiece[] } | null;
  assetOptions: { id: string; label: string; hint?: string }[];
  warehouseOptions: { id: string; label: string }[];
};

export type TrajectorySegmentView = {
  kind: "ASSET" | "WAREHOUSE";
  placeId: string;
  placeName: string;
  from: string;
  // null: la pieza sigue ahí.
  until: string | null;
  reason: string | null;
};

export type ComponentTrajectory = {
  id: string;
  label: string;
  serial: string | null;
  condition: AssetCondition;
  isDisposed: boolean;
  segments: TrajectorySegmentView[];
  // Cambios de condición, del más reciente al más antiguo; no mueven la pieza.
  conditionChanges: {
    at: string;
    before: AssetCondition;
    after: AssetCondition;
    reason: string | null;
  }[];
};

export type HoldingRow = {
  id: string;
  categoryName: string;
  placeName: string;
  isPerson: boolean;
  quantity: number;
};

export type AccessoryOptions = {
  categories: { id: string; label: string }[];
  warehouses: { id: string; label: string }[];
  // El almacén general de la ciudad de quien opera, si tiene; si no, null.
  defaultWarehouseId: string | null;
  people: AssignmentOptions["people"];
};

export type AssetRequestRow = {
  id: string;
  number: number;
  kind: "NUEVO" | "REEMPLAZO" | "DEVOLUCION";
  status: "PENDIENTE" | "APROBADA" | "RECHAZADA" | "RETIRADA" | "ATENDIDA";
  requesterName: string;
  beneficiaryName: string;
  categoryId: string | null;
  // Tipo de equipo pedido o etiqueta del equipo a reemplazar o devolver.
  what: string;
  reason: string;
  decisionComment: string | null;
  createdAt: string;
  canDecide: boolean;
  canWithdraw: boolean;
  canFulfill: boolean;
};

export type RequestOptions = {
  people: { id: string; label: string }[];
  categories: { id: string; label: string }[];
  heldAssets: { id: string; label: string; custodianId: string }[];
  // Solo para TI: equipos en un almacén general para atender.
  stock: { id: string; label: string; hint?: string; categoryId: string }[];
  warehouses: { id: string; label: string }[];
};

export type TransferRow = {
  id: string;
  number: number;
  status: "EN_TRANSITO" | "RECIBIDO";
  originName: string;
  destinationName: string;
  sentByName: string;
  sentAt: string;
  receivedAt: string | null;
  items: string[];
};

export type TransferOptions = {
  warehouses: { id: string; label: string }[];
  items: {
    id: string;
    kind: "ASSET" | "COMPONENT";
    warehouseId: string;
    label: string;
  }[];
};

export type DisposalRow = {
  id: string;
  number: number;
  status: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  assetId: string;
  assetLabel: string;
  reason: string;
  requestedByName: string;
  requestedAt: string;
  decidedByName: string | null;
  decisionComment: string | null;
  canDecide: boolean;
};

export type AssetCatalogs = {
  warehouses: {
    id: string;
    code: string;
    name: string;
    kind: "GENERAL" | "TRANSITO" | "REPARACION";
    cityId: string | null;
    cityName: string | null;
    isActive: boolean;
  }[];
  cities: { id: string; label: string }[];
  categories: {
    id: string;
    name: string;
    tracking: "UNIDAD" | "CANTIDAD";
    hasItProfile: boolean;
    hasCapacity: boolean;
    isActive: boolean;
    assetCount: number;
    slots: { componentTypeId: string; maxCount: number }[];
  }[];
  componentTypes: {
    id: string;
    code: string;
    name: string;
    hasCapacity: boolean;
  }[];
};
