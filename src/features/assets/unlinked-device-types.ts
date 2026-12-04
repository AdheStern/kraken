// src/features/assets/unlinked-device-types.ts
// Tipos de presentación de la pantalla «Sin enlazar» (AGENTS.md §2.12): la última sincronización con Intune y
// Entra, los dispositivos que no enlazó y los equipos a los que TI puede enlazarlos. Aparte de types.ts, que ya
// pasa su límite.

export type DeviceSyncView = {
  startedAt: string;
  isFinished: boolean;
  linked: number;
  updated: number;
  unlinked: number;
  error: string | null;
};

export type UnlinkedDeviceRow = {
  id: string;
  source: "INTUNE" | "ENTRA";
  deviceName: string | null;
  serial: string | null;
  operatingSystem: string | null;
  primaryUser: string | null;
  lastSeenAt: string | null;
  reason: "SIN_COINCIDENCIA" | "VARIAS_COINCIDENCIAS";
};

export type LinkableAssetOption = {
  id: string;
  label: string;
  hint?: string;
  // Ya enlazado a un dispositivo de esa fuente: no se ofrece para otro.
  hasIntune: boolean;
  hasEntra: boolean;
};

// Filtros de la URL: texto (nombre, serial o usuario), fuente y motivo.
export type UnlinkedDeviceFilters = {
  search: string;
  source: UnlinkedDeviceRow["source"] | null;
  reason: UnlinkedDeviceRow["reason"] | null;
};

export type UnlinkedDevicesPage = {
  lastSync: DeviceSyncView | null;
  devices: UnlinkedDeviceRow[];
  // Sin enlazar en total, sin filtros: distingue «todo enlazado» de «nada coincide».
  total: number;
  assets: LinkableAssetOption[];
};
