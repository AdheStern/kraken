// src/server/assets/device-sync/graph-device-mapping.ts
// Convierte las respuestas de Graph (managedDevices de Intune y devices de Entra) en DirectoryDevice (AGENTS.md
// §2.12). Pura: el adaptador solo pide las páginas y las pasa por aquí.
import { z } from "zod";
import type { DefenderStatus } from "@/domain/assets/device-sync/defender-health";
import type {
  DirectoryDevice,
  JoinType,
} from "@/domain/assets/device-sync/device-sync-types";
import { toOsName } from "@/domain/assets/device-sync/to-os-name";

const text = z.string().nullish();

const intuneSchema = z.object({
  id: z.string(),
  azureADDeviceId: text,
  deviceName: text,
  serialNumber: text,
  operatingSystem: text,
  osVersion: text,
  isEncrypted: z.boolean().nullish(),
  complianceState: text,
  lastSyncDateTime: text,
  userPrincipalName: text,
  manufacturer: text,
  model: text,
  totalStorageSpaceInBytes: z.number().nullish(),
});

const flag = z.boolean().nullish();

const memorySchema = z.object({ physicalMemoryInBytes: z.number().nullish() });

const protectionSchema = z.object({
  malwareProtectionEnabled: flag,
  realTimeProtectionEnabled: flag,
  deviceState: text,
  signatureUpdateOverdue: flag,
  quickScanOverdue: flag,
  signatureVersion: text,
  lastQuickScanDateTime: text,
  lastReportedDateTime: text,
});

export type IntuneDetails = {
  memoryMb: number | null;
  defender: DefenderStatus | null;
};

const entraSchema = z.object({
  deviceId: z.string(),
  displayName: text,
  operatingSystem: text,
  operatingSystemVersion: text,
  trustType: text,
  approximateLastSignInDateTime: text,
});

const pageSchema = z.object({
  value: z.array(z.unknown()),
  "@odata.nextLink": z.string().nullish(),
});

const TRUST_TYPES: Record<string, JoinType> = {
  serverad: "HIBRIDO",
  azuread: "ENTRA",
  workplace: "REGISTRADO",
};
const EMPTY_GUID = "00000000-0000-0000-0000-000000000000";

export type GraphPage = { items: unknown[]; nextLink: string | null };

export function parseGraphPage(body: unknown): GraphPage {
  const page = pageSchema.parse(body);
  return { items: page.value, nextLink: page["@odata.nextLink"] ?? null };
}

// TRAMPA: el `id` de un objeto de Entra no es su `deviceId`; Intune guarda el `deviceId` en azureADDeviceId. Por
// eso el id de Entra es siempre el `deviceId`, aquí y en entraDeviceId de Intune: así matchDevices reconoce el
// objeto de Entra de un equipo que ya está en Intune y no lo cuenta dos veces.
export function toEntraDevice(raw: unknown): DirectoryDevice {
  const d = entraSchema.parse(raw);
  return {
    source: "ENTRA",
    id: d.deviceId,
    entraDeviceId: null,
    name: clean(d.displayName),
    serial: null,
    operatingSystem: toOsName(
      clean(d.operatingSystem),
      clean(d.operatingSystemVersion),
    ),
    osVersion: clean(d.operatingSystemVersion),
    joinType: TRUST_TYPES[(d.trustType ?? "").toLowerCase()] ?? null,
    isEncrypted: null,
    isCompliant: null,
    lastSeenAt: toInstant(d.approximateLastSignInDateTime),
    primaryUser: null,
    hardware: null,
    defender: null,
  };
}

// TRAMPA: joinType de managedDevice solo existe en Graph beta; en v1.0 se toma del objeto de Entra con el mismo
// deviceId (`joinByEntraId`), y sin él queda null (la ficha conserva lo que tenía).
export function toIntuneDevice(
  raw: unknown,
  joinByEntraId: ReadonlyMap<string, JoinType | null>,
): DirectoryDevice {
  const d = intuneSchema.parse(raw);
  const entraDeviceId =
    d.azureADDeviceId && d.azureADDeviceId !== EMPTY_GUID
      ? d.azureADDeviceId
      : null;
  return {
    source: "INTUNE",
    id: d.id,
    entraDeviceId,
    name: clean(d.deviceName),
    serial: clean(d.serialNumber),
    operatingSystem: toOsName(clean(d.operatingSystem), clean(d.osVersion)),
    osVersion: clean(d.osVersion),
    joinType: entraDeviceId ? (joinByEntraId.get(entraDeviceId) ?? null) : null,
    isEncrypted: d.isEncrypted ?? null,
    isCompliant: toCompliance(d.complianceState),
    lastSeenAt: toInstant(d.lastSyncDateTime),
    primaryUser: clean(d.userPrincipalName),
    hardware: {
      manufacturer: clean(d.manufacturer),
      model: clean(d.model),
      memoryMb: null,
      storageGb: d.totalStorageSpaceInBytes
        ? Math.round(d.totalStorageSpaceInBytes / 1e9)
        : null,
    },
    defender: null,
  };
}

// TRAMPA: en Graph v1.0 el listado de managedDevices trae physicalMemoryInBytes en 0; el valor real solo llega al
// pedir un equipo con $select. Un 0 es «sin dato».
export function toMemoryMb(raw: unknown): number | null {
  const bytes = memorySchema.parse(raw).physicalMemoryInBytes;
  return bytes ? Math.round(bytes / 2 ** 20) : null;
}

// TRAMPA: en v1.0, $expand=windowsProtectionState devuelve siempre null; el estado de Defender solo llega pidiendo
// managedDevices/{id}/windowsProtectionState, que responde 404 si el equipo no lo reporta.
export function toDefenderStatus(raw: unknown): DefenderStatus {
  const p = protectionSchema.parse(raw);
  return {
    isProtectionEnabled: p.malwareProtectionEnabled ?? null,
    isRealTimeEnabled: p.realTimeProtectionEnabled ?? null,
    threatState: clean(p.deviceState),
    isSignatureOverdue: p.signatureUpdateOverdue ?? null,
    isQuickScanOverdue: p.quickScanOverdue ?? null,
    signatureVersion: clean(p.signatureVersion),
    lastQuickScanAt: toInstant(p.lastQuickScanDateTime),
    reportedAt: toInstant(p.lastReportedDateTime),
  };
}

// POR QUÉ: en período de gracia el equipo ya incumple; «unknown», «error» o «conflict» no dicen nada.
function toCompliance(state: string | null | undefined): boolean | null {
  if (state === "compliant") return true;
  if (state === "noncompliant" || state === "inGracePeriod") return false;
  return null;
}

// TRAMPA: Intune pone 0001-01-01 a un equipo que nunca sincronizó.
function toInstant(value: string | null | undefined): string | null {
  if (!value || value.startsWith("0001-")) return null;
  return Number.isNaN(Date.parse(value)) ? null : value;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = (value ?? "").trim();
  return trimmed || null;
}
