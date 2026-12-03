// src/server/assets/link-unlinked-device.ts
// TI enlaza a mano un dispositivo de Intune o Entra que la sincronización no pudo enlazar (AGENTS.md §2.12): guarda
// su id en el activo, la ficha pasa a esa fuente y el dispositivo sale de la lista, en una transacción.
// LIMITACIÓN: la ficha no cambia ahora; la completa la próxima pasada del job.
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { lockAsset } from "./lock-asset";

const SOURCE_NAME = { INTUNE: "Intune", ENTRA: "Entra" };

export async function linkUnlinkedDevice(
  tx: Tx,
  actorId: string,
  input: { unlinkedId: string; assetId: string },
): Promise<{ tag: string }> {
  const device = await tx.unlinkedDevice.findUnique({
    where: { id: input.unlinkedId },
  });
  if (!device)
    throw new AssetRuleError(
      "NOT_FOUND",
      "Ese dispositivo ya se enlazó o salió de la lista; vuelve a cargar la pantalla.",
    );
  const asset = await lockAsset(tx, input.assetId);
  const category = await tx.assetCategory.findUniqueOrThrow({
    where: { id: asset.categoryId },
    select: { hasItProfile: true },
  });
  if (!category.hasItProfile || asset.status === "BAJA")
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} no lleva ficha de TI o está dado de baja.`,
    );
  const field = device.source === "INTUNE" ? "intuneDeviceId" : "entraDeviceId";
  const source = SOURCE_NAME[device.source];
  if (asset[field] !== null && asset[field] !== device.externalId)
    throw new AssetRuleError(
      "CONFLICT",
      `${asset.tag} ya está enlazado a otro equipo de ${source}.`,
    );
  const other = await tx.asset.findFirst({
    where: { [field]: device.externalId, id: { not: asset.id } },
    select: { tag: true },
  });
  if (other)
    throw new AssetRuleError(
      "CONFLICT",
      `Ese equipo de ${source} ya está enlazado a ${other.tag}.`,
    );
  // POR QUÉ: Intune trae más que Entra (cifrado, cumplimiento); un activo ya en Intune no baja a Entra.
  const profileSource =
    device.source === "ENTRA" && asset.profileSource === "INTUNE"
      ? "INTUNE"
      : device.source;
  await tx.asset.update({
    where: { id: asset.id },
    data: { [field]: device.externalId, profileSource },
  });
  await tx.unlinkedDevice.delete({ where: { id: device.id } });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "ENLACE_DISPOSITIVO",
    before: { [field]: asset[field], profileSource: asset.profileSource },
    after: {
      [field]: device.externalId,
      profileSource,
      deviceName: device.deviceName,
    },
  });
  return { tag: asset.tag };
}
