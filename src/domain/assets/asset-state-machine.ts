// src/domain/assets/asset-state-machine.ts
// Estados de un activo y de una pieza y sus transiciones permitidas (AGENTS.md §8, §2.12). La interfaz muestra
// solo estas; el servidor vuelve a validarlas.

export type AssetStatus =
  | "EN_ALMACEN"
  | "ASIGNADO"
  | "EN_TRANSITO"
  | "EN_REPARACION"
  | "BAJA";

export type ComponentStatus = "INSTALADO" | "SUELTO" | "EN_TRANSITO" | "BAJA";

// REGLA: solo se da de baja lo que está en un almacén; BAJA es terminal (§2.12).
const ASSET_TRANSITIONS: Readonly<Record<AssetStatus, readonly AssetStatus[]>> =
  {
    EN_ALMACEN: ["ASIGNADO", "EN_TRANSITO", "EN_REPARACION", "BAJA"],
    ASIGNADO: ["EN_ALMACEN", "EN_REPARACION"],
    EN_TRANSITO: ["EN_ALMACEN"],
    EN_REPARACION: ["EN_ALMACEN", "ASIGNADO"],
    BAJA: [],
  };

const COMPONENT_TRANSITIONS: Readonly<
  Record<ComponentStatus, readonly ComponentStatus[]>
> = {
  INSTALADO: ["SUELTO"],
  SUELTO: ["INSTALADO", "EN_TRANSITO", "BAJA"],
  EN_TRANSITO: ["SUELTO"],
  BAJA: [],
};

export function canTransitionAsset(
  from: AssetStatus,
  to: AssetStatus,
): boolean {
  return ASSET_TRANSITIONS[from].includes(to);
}

export function canTransitionComponent(
  from: ComponentStatus,
  to: ComponentStatus,
): boolean {
  return COMPONENT_TRANSITIONS[from].includes(to);
}

export type AssetRequestStatus =
  | "PENDIENTE"
  | "APROBADA"
  | "RECHAZADA"
  | "RETIRADA"
  | "ATENDIDA";

// REGLA: TI rechaza con motivo una aprobada que no puede atender; RECHAZADA, RETIRADA y ATENDIDA son terminales (§8).
const REQUEST_TRANSITIONS: Readonly<
  Record<AssetRequestStatus, readonly AssetRequestStatus[]>
> = {
  PENDIENTE: ["APROBADA", "RECHAZADA", "RETIRADA"],
  APROBADA: ["ATENDIDA", "RECHAZADA"],
  RECHAZADA: [],
  RETIRADA: [],
  ATENDIDA: [],
};

export function canTransitionAssetRequest(
  from: AssetRequestStatus,
  to: AssetRequestStatus,
): boolean {
  return REQUEST_TRANSITIONS[from].includes(to);
}
