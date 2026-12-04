// src/server/assets/update-asset-it-profile.ts
// Cambia la ficha de TI de un equipo (nombre, sistema operativo, dominio, cifrado, antivirus, notas): un
// movimiento CAMBIO_FICHA con solo lo que cambió, antes y después, en la misma transacción (AGENTS.md §2.12).
// REGLA: lo que trae Intune o Entra es de solo lectura; cambiarlo a mano se rechaza (§2.12).
import { toReadOnlyProfileFields } from "@/domain/assets/device-sync/read-only-profile-fields";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { AssetRuleError } from "./asset-errors";
import { lockAsset } from "./lock-asset";

export type ItProfileData = {
  hostname: string | null;
  operatingSystem: string | null;
  osVersion: string | null;
  isDomainJoined: boolean | null;
  domain: string | null;
  isDiskEncrypted: boolean | null;
  antivirus: string | null;
  notes: string | null;
};

const KEYS = [
  "hostname",
  "operatingSystem",
  "osVersion",
  "isDomainJoined",
  "domain",
  "isDiskEncrypted",
  "antivirus",
  "notes",
] as const satisfies readonly (keyof ItProfileData)[];

const SOURCE = { MANUAL: "la carga manual", INTUNE: "Intune", ENTRA: "Entra" };

export async function updateAssetItProfile(
  tx: Tx,
  actorId: string,
  assetId: string,
  profile: ItProfileData,
): Promise<{ changed: number }> {
  const asset = await lockAsset(tx, assetId);
  const category = await tx.assetCategory.findUniqueOrThrow({
    where: { id: asset.categoryId },
    select: { hasItProfile: true },
  });
  if (!category.hasItProfile || asset.status === "BAJA")
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} no lleva ficha de TI o está dado de baja.`,
    );
  const changed = KEYS.filter((key) => asset[key] !== profile[key]);
  if (changed.length === 0) return { changed: 0 };
  const synced = toReadOnlyProfileFields(asset.profileSource);
  if (changed.some((key) => (synced as readonly string[]).includes(key)))
    throw new AssetRuleError(
      "VALIDATION",
      `La ficha de ${asset.tag} viene de ${SOURCE[asset.profileSource]}: nombre, sistema operativo, dominio${asset.profileSource === "INTUNE" ? ", cifrado y antivirus" : ""} se actualizan solos cada noche. Cambia solo los demás campos.`,
    );
  const before = Object.fromEntries(changed.map((key) => [key, asset[key]]));
  const after = Object.fromEntries(changed.map((key) => [key, profile[key]]));
  const operation = await tx.assetOperation.create({
    data: { kind: "FICHA", actorId },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "CAMBIO_FICHA",
      assetId: asset.id,
      profileBefore: before,
      profileAfter: after,
    },
  });
  await tx.asset.update({ where: { id: asset.id }, data: after });
  await recordAudit(tx, {
    actorId,
    entity: "activos.activo",
    entityId: asset.id,
    action: "CAMBIO_FICHA",
    before,
    after,
  });
  return { changed: changed.length };
}
