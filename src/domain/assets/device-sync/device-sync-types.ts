// src/domain/assets/device-sync/device-sync-types.ts
// Tipos de la sincronización de la ficha de TI con Intune y Entra (AGENTS.md §2.12): el dispositivo tal como lo
// reporta cada directorio, ya normalizado por el adaptador, y lo que el activo guarda para enlazarlo.
import type { DefenderStatus } from "./defender-health";

export type DeviceSourceCode = "INTUNE" | "ENTRA";

// TRAMPA: «HIBRIDO» es unido al AD local (dominio) y a Entra; «ENTRA» es solo unido a Entra, sin dominio.
export type JoinType = "HIBRIDO" | "ENTRA" | "REGISTRADO";

export type DirectoryDevice = {
  source: DeviceSourceCode;
  // id del dispositivo en su directorio (managedDevice.id o device.id).
  id: string;
  // En Intune, el id de su objeto en Entra (azureADDeviceId): evita contar el mismo equipo dos veces.
  entraDeviceId: string | null;
  name: string | null;
  serial: string | null;
  operatingSystem: string | null;
  osVersion: string | null;
  joinType: JoinType | null;
  // Solo Intune lo sabe; Entra deja null.
  isEncrypted: boolean | null;
  isCompliant: boolean | null;
  lastSeenAt: string | null;
  primaryUser: string | null;
  // Solo Intune; la RAM se lee aparte, equipo por equipo (Graph no la da en el listado).
  hardware: ReportedDeviceHardware | null;
  // Solo Intune, leído con la RAM; null si el equipo no lo reporta.
  defender: DefenderStatus | null;
};

export type ReportedDeviceHardware = {
  manufacturer: string | null;
  model: string | null;
  memoryMb: number | null;
  storageGb: number | null;
};

export type LinkableAsset = {
  id: string;
  serial: string | null;
  hostname: string | null;
  intuneDeviceId: string | null;
  entraDeviceId: string | null;
};

export type DeviceLink = {
  assetId: string;
  device: DirectoryDevice;
  // true si el enlace se hizo en esta pasada (por serial o por nombre), no por un id ya guardado.
  isNew: boolean;
};

export type UnlinkedReasonCode = "SIN_COINCIDENCIA" | "VARIAS_COINCIDENCIAS";

export type UnlinkedDeviceResult = {
  device: DirectoryDevice;
  reason: UnlinkedReasonCode;
};

export type DeviceMatch = {
  links: DeviceLink[];
  unlinked: UnlinkedDeviceResult[];
};
