// src/server/assets/device-sync/select-device-directory.ts
// Elige el directorio de equipos: Graph si está el registro de app de dispositivos (AGENTS.md §10); sin él, null y
// el job assets.sync-devices no corre (§2.12).
import type { DeviceDirectory } from "./device-directory";
import { GraphDeviceDirectory } from "./graph-device-directory";

type Env = Record<string, string | undefined>;

export function selectDeviceDirectory(
  env: Env = process.env,
): DeviceDirectory | null {
  const tenantId = env.ENTRA_TENANT_ID;
  const clientId = env.DEVICES_CLIENT_ID;
  const clientSecret = env.DEVICES_CLIENT_SECRET;
  if (!tenantId || !clientId || !clientSecret) return null;
  return new GraphDeviceDirectory({ tenantId, clientId, clientSecret });
}
