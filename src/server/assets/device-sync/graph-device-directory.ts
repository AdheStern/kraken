// src/server/assets/device-sync/graph-device-directory.ts
// Equipos de Intune y de Entra por Microsoft Graph v1.0 con credenciales de aplicación de solo lectura (AGENTS.md
// §2.12, §10 DEVICES_CLIENT_ID). Sin SDK: unas pocas llamadas GET no justifican la dependencia (§0.14).
import type {
  DirectoryDevice,
  JoinType,
} from "@/domain/assets/device-sync/device-sync-types";
import {
  type GraphAppCredentials,
  GraphAppToken,
  GraphTokenError,
} from "@/server/graph/graph-app-token";
import { type DeviceDirectory, DeviceDirectoryError } from "./device-directory";
import {
  type IntuneDetails,
  parseGraphPage,
  toDefenderStatus,
  toEntraDevice,
  toIntuneDevice,
  toMemoryMb,
} from "./graph-device-mapping";

const GRAPH_URL = "https://graph.microsoft.com/v1.0";
const MANAGED_DEVICES_URL = `${GRAPH_URL}/deviceManagement/managedDevices`;
const INTUNE_URL = `${MANAGED_DEVICES_URL}?$select=id,azureADDeviceId,deviceName,serialNumber,operatingSystem,osVersion,isEncrypted,complianceState,lastSyncDateTime,userPrincipalName,manufacturer,model,totalStorageSpaceInBytes`;
const ENTRA_URL = `${GRAPH_URL}/devices?$top=999&$select=id,deviceId,displayName,operatingSystem,operatingSystemVersion,trustType,approximateLastSignInDateTime`;

export class GraphDeviceDirectory implements DeviceDirectory {
  readonly name = "graph";
  private readonly token: GraphAppToken;
  // POR QUÉ: Intune necesita el tipo de unión de Entra; la lista se pide una sola vez por instancia (una pasada).
  private entra: Promise<DirectoryDevice[]> | null = null;

  constructor(credentials: GraphAppCredentials) {
    this.token = new GraphAppToken(credentials);
  }

  listEntraDevices(): Promise<DirectoryDevice[]> {
    this.entra ??= this.fetchAll(ENTRA_URL).then((items) =>
      items.map(toEntraDevice),
    );
    return this.entra;
  }

  async listIntuneDevices(): Promise<DirectoryDevice[]> {
    const entra = await this.listEntraDevices();
    const joins = new Map<string, JoinType | null>(
      entra.map((d) => [d.id, d.joinType]),
    );
    const items = await this.fetchAll(INTUNE_URL);
    return items.map((item) => toIntuneDevice(item, joins));
  }

  async readIntuneDetails(intuneId: string): Promise<IntuneDetails> {
    const device = `${MANAGED_DEVICES_URL}/${encodeURIComponent(intuneId)}`;
    const [memory, protection] = await Promise.all([
      this.get(`${device}?$select=id,physicalMemoryInBytes`),
      this.get(`${device}/windowsProtectionState`).catch((error: unknown) => {
        if (error instanceof DeviceDirectoryError && error.status === 404)
          return null;
        throw error;
      }),
    ]);
    return {
      memoryMb: toMemoryMb(memory),
      defender: protection ? toDefenderStatus(protection) : null,
    };
  }

  private async fetchAll(firstUrl: string): Promise<unknown[]> {
    const items: unknown[] = [];
    let url: string | null = firstUrl;
    while (url) {
      const page = parseGraphPage(await this.get(url));
      items.push(...page.items);
      url = page.nextLink;
    }
    return items;
  }

  private async get(url: string): Promise<unknown> {
    const response = await fetch(url, {
      headers: {
        authorization: `Bearer ${await this.accessToken()}`,
        accept: "application/json",
      },
      signal: AbortSignal.timeout(30_000),
    }).catch((error: unknown) => {
      throw new DeviceDirectoryError(null, String(error));
    });
    if (response.status === 401) this.token.invalidate();
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new DeviceDirectoryError(response.status, detail);
    }
    return response.json();
  }

  private async accessToken(): Promise<string> {
    return this.token.get().catch((error: unknown) => {
      throw error instanceof GraphTokenError
        ? new DeviceDirectoryError(error.status, error.message)
        : error;
    });
  }
}
