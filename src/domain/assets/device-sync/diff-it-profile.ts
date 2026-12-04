// src/domain/assets/device-sync/diff-it-profile.ts
// Qué cambia en la ficha de TI de un activo con lo que reporta su directorio (AGENTS.md §2.12): solo los campos
// que el directorio conoce; lo demás (dominio por nombre, notas) sigue manual. Devuelve el antes y el
// después de lo que cambió, o null si no cambió nada: eso es el movimiento CAMBIO_FICHA.
import { DEFENDER_ANTIVIRUS } from "./defender-health";
import type { DirectoryDevice } from "./device-sync-types";

export type SyncedProfile = {
  hostname: string | null;
  operatingSystem: string | null;
  osVersion: string | null;
  isDomainJoined: boolean | null;
  isDiskEncrypted: boolean | null;
  antivirus: string | null;
};

export type ProfileDiff = {
  before: Partial<SyncedProfile>;
  after: Partial<SyncedProfile>;
};

const FIELDS = [
  "hostname",
  "operatingSystem",
  "osVersion",
  "isDomainJoined",
  "isDiskEncrypted",
  "antivirus",
] as const;

// REGLA: «en dominio» = unido al AD local (híbrido). Solo unido a Entra no es dominio. Entra no sabe del
// cifrado ni del antivirus: se conserva lo que había. Con estado de Defender en Intune, el antivirus es Defender.
export function toSyncedProfile(
  device: DirectoryDevice,
  current: SyncedProfile,
): SyncedProfile {
  return {
    hostname: device.name ?? current.hostname,
    operatingSystem: device.operatingSystem ?? current.operatingSystem,
    osVersion: device.osVersion ?? current.osVersion,
    isDomainJoined:
      device.joinType === null
        ? current.isDomainJoined
        : device.joinType === "HIBRIDO",
    isDiskEncrypted:
      device.source === "INTUNE" && device.isEncrypted !== null
        ? device.isEncrypted
        : current.isDiskEncrypted,
    antivirus: device.defender ? DEFENDER_ANTIVIRUS : current.antivirus,
  };
}

export function diffItProfile(
  current: SyncedProfile,
  next: SyncedProfile,
): ProfileDiff | null {
  const before: Partial<SyncedProfile> = {};
  const after: Partial<SyncedProfile> = {};
  for (const field of FIELDS) {
    if (current[field] === next[field]) continue;
    Object.assign(before, { [field]: current[field] });
    Object.assign(after, { [field]: next[field] });
  }
  return Object.keys(after).length === 0 ? null : { before, after };
}
