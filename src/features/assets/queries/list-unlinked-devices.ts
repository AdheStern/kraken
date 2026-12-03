// src/features/assets/queries/list-unlinked-devices.ts
// Pantalla «Sin enlazar» (AGENTS.md §2.12): la última pasada de la sincronización, los dispositivos de Intune y
// Entra que no enlazó y los equipos con ficha de TI a los que TI puede enlazarlos.
// REGLA: solo TI (canOperateAssets); los equipos pasan por scopeAssetQuery (regla 7).
import { canOperateAssets } from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { UnlinkedDevicesPage } from "../unlinked-device-types";

export async function listUnlinkedDevices(
  user: SessionUser,
): Promise<UnlinkedDevicesPage | null> {
  if (!canOperateAssets(user)) return null;
  const [lastSync, devices, assets] = await Promise.all([
    prisma.deviceSync.findFirst({ orderBy: { startedAt: "desc" } }),
    prisma.unlinkedDevice.findMany({
      orderBy: [{ source: "asc" }, { deviceName: "asc" }],
    }),
    prisma.asset.findMany({
      where: {
        AND: [
          scopeAssetQuery(user),
          { status: { not: "BAJA" }, category: { hasItProfile: true } },
        ],
      },
      orderBy: { tag: "asc" },
      select: {
        id: true,
        tag: true,
        brand: true,
        model: true,
        serial: true,
        hostname: true,
        intuneDeviceId: true,
        entraDeviceId: true,
      },
    }),
  ]);
  return {
    lastSync: lastSync && {
      startedAt: lastSync.startedAt.toISOString(),
      isFinished: lastSync.finishedAt !== null,
      linked: lastSync.linked,
      updated: lastSync.updated,
      unlinked: lastSync.unlinked,
      error: lastSync.error,
    },
    devices: devices.map((d) => ({
      id: d.id,
      source: d.source,
      deviceName: d.deviceName,
      serial: d.serial,
      operatingSystem:
        [d.operatingSystem, d.osVersion].filter(Boolean).join(" ") || null,
      primaryUser: d.primaryUser,
      lastSeenAt: d.lastSeenAt?.toISOString() ?? null,
      reason: d.reason,
    })),
    assets: assets.map((a) => ({
      id: a.id,
      label: [a.tag, a.brand, a.model, a.hostname].filter(Boolean).join(" · "),
      hint: a.serial ? `S/N ${a.serial}` : undefined,
      hasIntune: a.intuneDeviceId !== null,
      hasEntra: a.entraDeviceId !== null,
    })),
  };
}
