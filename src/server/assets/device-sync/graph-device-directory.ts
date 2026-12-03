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
} from "@/server/graph/graph-app-token";
import { type DeviceDirectory, DeviceDirectoryError } from "./device-directory";
import {
  parseGraphPage,
  toEntraDevice,
  toIntuneDevice,
} from "./graph-device-mapping";

const GRAPH_URL = "https://graph.microsoft.com/v1.0";
const INTUNE_URL = `${GRAPH_URL}/deviceManagement/managedDevices?$select=id,azureADDeviceId,deviceName,serialNumber,operatingSystem,osVersion,isEncrypted,complianceState,lastSyncDateTime,userPrincipalName`;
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
    try {
      const response = await fetch(url, {
        headers: {
          authorization: `Bearer ${await this.token.get()}`,
          accept: "application/json",
        },
        signal: AbortSignal.timeout(30_000),
      });
      if (response.status === 401) this.token.invalidate();
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300);
        throw new Error(`respondió ${response.status}: ${detail}`);
      }
      return await response.json();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new DeviceDirectoryError(`Graph (equipos) no responde: ${detail}`);
    }
  }
}
