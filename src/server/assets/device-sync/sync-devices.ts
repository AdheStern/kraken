// src/server/assets/device-sync/sync-devices.ts
// Una pasada del job assets.sync-devices (AGENTS.md §2.12, §7 jobs): lee Intune y Entra, enlaza con matchDevices,
// actualiza la ficha de cada activo enlazado, reemplaza la lista de sin enlazar y deja la pasada registrada.

import type {
  DeviceLink,
  UnlinkedDeviceResult,
} from "@/domain/assets/device-sync/device-sync-types";
import { matchDevices } from "@/domain/assets/device-sync/match-devices";
import type { Clock } from "@/domain/clock";
import type { PrismaClient } from "@/generated/prisma/client";
import { AssetRuleError } from "@/server/assets/asset-errors";
import { log } from "@/server/log";
import { applyDeviceLink } from "./apply-device-link";
import { type DeviceDirectory, DeviceDirectoryError } from "./device-directory";

export type SyncDevicesResult = {
  linked: number;
  updated: number;
  unlinked: number;
  failed: number;
};

const JOB = "assets.sync-devices";
// POR QUÉ: una pasada sin terminar más vieja que esto es un proceso que murió; no bloquea la siguiente.
const STALE_RUN_MS = 30 * 60_000;

export async function syncDevices(
  db: PrismaClient,
  directory: DeviceDirectory,
  clock: Clock,
): Promise<SyncDevicesResult> {
  await assertNoRunningSync(db, clock.now());
  const run = await db.deviceSync.create({ data: { startedAt: clock.now() } });
  try {
    const result = await runPass(db, directory, clock.now());
    await db.deviceSync.update({
      where: { id: run.id },
      data: {
        finishedAt: clock.now(),
        linked: result.linked,
        updated: result.updated,
        unlinked: result.unlinked,
        error:
          result.failed > 0
            ? `${result.failed} equipos no se pudieron actualizar.`
            : null,
      },
    });
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    log("error", "la sincronización de equipos falló", {
      job: JOB,
      error: message,
      ...(error instanceof DeviceDirectoryError && {
        status: error.status,
        detail: error.detail,
      }),
    });
    await db.deviceSync.update({
      where: { id: run.id },
      data: { finishedAt: clock.now(), error: message.slice(0, 1000) },
    });
    throw error;
  }
}

// LIMITACIÓN: dos arranques en el mismo instante pueden pasar ambos; cada equipo se actualiza en su transacción
// con el activo bloqueado y solo con lo que cambió, así que repetir una pasada no duplica movimientos.
async function assertNoRunningSync(db: PrismaClient, now: Date) {
  const running = await db.deviceSync.findFirst({
    where: {
      finishedAt: null,
      startedAt: { gt: new Date(now.getTime() - STALE_RUN_MS) },
    },
    select: { id: true },
  });
  if (running)
    throw new AssetRuleError(
      "CONFLICT",
      "Ya hay una sincronización en curso. Espera a que termine y vuelve a intentarlo.",
    );
}

async function runPass(
  db: PrismaClient,
  directory: DeviceDirectory,
  now: Date,
): Promise<SyncDevicesResult> {
  const [intune, entra] = await Promise.all([
    directory.listIntuneDevices(),
    directory.listEntraDevices(),
  ]);
  const assets = await db.asset.findMany({
    where: { status: { not: "BAJA" }, category: { hasItProfile: true } },
    select: {
      id: true,
      serial: true,
      hostname: true,
      intuneDeviceId: true,
      entraDeviceId: true,
    },
  });
  const match = matchDevices(assets, intune, entra, now);
  let updated = 0;
  let failed = 0;
  // POR QUÉ: una transacción por equipo; si uno falla (p. ej. su id de Entra ya está en otro activo), los demás
  // se actualizan igual y el error queda en el registro y en la pasada.
  for (const link of match.links) {
    try {
      const detailed = await readDetails(directory, link);
      if (await applyDeviceLink(db, detailed, now)) updated++;
    } catch (error) {
      failed++;
      log("error", "no se pudo actualizar un equipo", {
        job: JOB,
        assetId: link.assetId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  await replaceUnlinked(db, match.unlinked, now);
  return {
    linked: match.links.length - failed,
    updated,
    unlinked: match.unlinked.length,
    failed,
  };
}

// POR QUÉ: sin la RAM ni el estado de Defender la ficha se actualiza igual; se conserva lo que había y el error
// queda en el registro.
async function readDetails(
  directory: DeviceDirectory,
  link: DeviceLink,
): Promise<DeviceLink> {
  const { device } = link;
  if (device.source !== "INTUNE" || !device.hardware) return link;
  const details = await directory
    .readIntuneDetails(device.id)
    .catch((error: unknown) => {
      log("warn", "no se pudo leer la RAM ni el antivirus de un equipo", {
        job: JOB,
        assetId: link.assetId,
        error: error instanceof Error ? error.message : String(error),
      });
      return { memoryMb: null, defender: null };
    });
  return {
    ...link,
    device: {
      ...device,
      hardware: { ...device.hardware, memoryMb: details.memoryMb },
      defender: details.defender,
    },
  };
}

async function replaceUnlinked(
  db: PrismaClient,
  unlinked: readonly UnlinkedDeviceResult[],
  now: Date,
) {
  await db.$transaction(async (tx) => {
    await tx.unlinkedDevice.deleteMany({});
    await tx.unlinkedDevice.createMany({
      data: unlinked.map(({ device, reason }) => ({
        source: device.source,
        externalId: device.id,
        deviceName: device.name,
        serial: device.serial,
        operatingSystem: device.operatingSystem,
        osVersion: device.osVersion,
        primaryUser: device.primaryUser,
        lastSeenAt: device.lastSeenAt ? new Date(device.lastSeenAt) : null,
        reason,
        seenAt: now,
      })),
      skipDuplicates: true,
    });
  });
}
