// src/server/assets/device-sync/device-directory.ts
// Contrato del directorio de equipos (Adapter, AGENTS.md §9 L, §2.12): hoy Graph (Intune y Entra); en los tests,
// uno falso. Devuelve los dispositivos ya normalizados para matchDevices.
import type { DirectoryDevice } from "@/domain/assets/device-sync/device-sync-types";

export interface DeviceDirectory {
  readonly name: string;
  listIntuneDevices(): Promise<DirectoryDevice[]>;
  listEntraDevices(): Promise<DirectoryDevice[]>;
}

// REGLA: un directorio que no responde es EXTERNAL_UNAVAILABLE (AGENTS.md §7); el job deja la pasada con el error.
export class DeviceDirectoryError extends Error {
  readonly code = "EXTERNAL_UNAVAILABLE";

  constructor(message: string) {
    super(message);
    this.name = "DeviceDirectoryError";
  }
}
