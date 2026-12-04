// src/server/assets/device-sync/apply-device-link.ts
// Aplica a un activo lo que su directorio reporta (AGENTS.md §2.12): guarda los ids del enlace, la fuente, la hora
// de lectura, el cumplimiento y la última conexión, y un CAMBIO_FICHA sin actor con lo que cambió de la ficha.
import type { DeviceLink } from "@/domain/assets/device-sync/device-sync-types";
import {
  diffItProfile,
  type ProfileDiff,
  type SyncedProfile,
  toSyncedProfile,
} from "@/domain/assets/device-sync/diff-it-profile";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { type LockedAsset, lockAsset } from "../lock-asset";
import { itStaffIds } from "../requests/request-people";

const REASONS = {
  INTUNE: "Sincronización con Intune",
  ENTRA: "Sincronización con Entra",
} as const;

// REGLA: la ficha (caché) y su CAMBIO_FICHA van en la misma transacción, una por equipo (AGENTS.md regla 6).
export async function applyDeviceLink(
  db: PrismaClient,
  link: DeviceLink,
  now: Date,
): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const asset = await lockAsset(tx, link.assetId);
    if (asset.status === "BAJA") return false;
    const { device } = link;
    const current = pickProfile(asset);
    const next = toSyncedProfile(device, current);
    const diff = diffItProfile(current, next);
    await tx.asset.update({
      where: { id: asset.id },
      data: {
        ...next,
        ...(device.source === "INTUNE"
          ? { intuneDeviceId: device.id }
          : { entraDeviceId: device.id }),
        ...(device.entraDeviceId
          ? { entraDeviceId: device.entraDeviceId }
          : {}),
        profileSource: device.source,
        profileReadAt: now,
        isCompliant: device.isCompliant,
        lastSeenAt: device.lastSeenAt ? new Date(device.lastSeenAt) : null,
        ...toReportedHardware(device.hardware),
        ...(device.defender ? { defenderStatus: device.defender } : {}),
      },
    });
    if (diff) await recordProfileChange(tx, asset.id, device.source, diff);
    // LIMITACIÓN: solo se avisa al enlazar o cuando la ficha cambió, para no repetir el mismo aviso cada noche.
    if (link.isNew || diff) await warnOtherUser(tx, asset, device.primaryUser);
    return diff !== null;
  });
}

// POR QUÉ: el hardware reportado es una lectura del directorio, como el cumplimiento: no es parte de la ficha ni
// deja CAMBIO_FICHA. Un dato que no llegó (null) conserva el anterior.
function toReportedHardware(hardware: DeviceLink["device"]["hardware"]) {
  if (!hardware) return {};
  return {
    reportedManufacturer: hardware.manufacturer ?? undefined,
    reportedModel: hardware.model ?? undefined,
    reportedMemoryMb: hardware.memoryMb ?? undefined,
    reportedStorageGb: hardware.storageGb ?? undefined,
  };
}

async function recordProfileChange(
  tx: Tx,
  assetId: string,
  source: DeviceLink["device"]["source"],
  diff: ProfileDiff,
) {
  const operation = await tx.assetOperation.create({
    data: { kind: "FICHA", actorId: null, reason: REASONS[source] },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "CAMBIO_FICHA",
      assetId,
      profileBefore: diff.before,
      profileAfter: diff.after,
    },
  });
}

function pickProfile(asset: LockedAsset): SyncedProfile {
  return {
    hostname: asset.hostname,
    operatingSystem: asset.operatingSystem,
    osVersion: asset.osVersion,
    isDomainJoined: asset.isDomainJoined,
    isDiskEncrypted: asset.isDiskEncrypted,
    antivirus: asset.antivirus,
  };
}

// REGLA: el custodio nunca cambia solo; si el usuario principal de Intune es otro, se avisa a TI (§2.12).
// TRAMPA: Intune da el UPN; se compara con el correo del custodio, que en DIMA coincide con su UPN.
async function warnOtherUser(
  tx: Tx,
  asset: LockedAsset,
  primaryUser: string | null,
) {
  if (!primaryUser) return;
  const custodian = asset.custodianId
    ? await tx.user.findUnique({
        where: { id: asset.custodianId },
        select: { email: true, name: true },
      })
    : null;
  if (custodian?.email.toLowerCase() === primaryUser.toLowerCase()) return;
  const holder = custodian
    ? `su custodio es ${custodian.name}`
    : "está en un almacén";
  await notify(tx, {
    event: "ACTIVO_CUSTODIO_DISTINTO",
    userIds: await itStaffIds(tx),
    title: `${asset.tag}: el usuario de Intune no es el custodio`,
    body: `Intune dice que ${primaryUser} usa ${asset.tag}, pero ${holder}. El custodio no cambia solo: revisa la entrega.`,
    link: `/activos/${asset.id}`,
  });
}
