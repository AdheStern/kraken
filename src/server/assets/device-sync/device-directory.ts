// src/server/assets/device-sync/device-directory.ts
// Contrato del directorio de equipos (Adapter, AGENTS.md §9 L, §2.12): hoy Graph (Intune y Entra); en los tests,
// uno falso. Devuelve los dispositivos ya normalizados para matchDevices.
import type { DirectoryDevice } from "@/domain/assets/device-sync/device-sync-types";
import type { IntuneDetails } from "./graph-device-mapping";

export interface DeviceDirectory {
  readonly name: string;
  listIntuneDevices(): Promise<DirectoryDevice[]>;
  listEntraDevices(): Promise<DirectoryDevice[]>;
  // RAM total y estado de Defender de un equipo de Intune (Graph no los da en el listado).
  readIntuneDetails(intuneId: string): Promise<IntuneDetails>;
}

// REGLA: un directorio que falla es EXTERNAL_UNAVAILABLE (AGENTS.md §7); el job deja la pasada con el error.
// POR QUÉ: el mensaje dice a TI qué revisar; la respuesta cruda de Graph (detail) va solo al log.
export class DeviceDirectoryError extends Error {
  readonly code = "EXTERNAL_UNAVAILABLE";

  constructor(
    readonly status: number | null,
    readonly detail: string,
  ) {
    super(toDirectoryMessage(status));
    this.name = "DeviceDirectoryError";
  }
}

function toDirectoryMessage(status: number | null): string {
  if (status === 403)
    return "Microsoft Graph negó el acceso: la app de dispositivos necesita los permisos de aplicación DeviceManagementManagedDevices.Read.All y Device.Read.All con consentimiento de administrador.";
  if (status === 400 || status === 401)
    return "Entra rechazó las credenciales de la app de dispositivos: revisa DEVICES_CLIENT_ID y DEVICES_CLIENT_SECRET (¿venció el secreto?).";
  return "Intune o Entra no respondieron. Intenta de nuevo en unos minutos.";
}
