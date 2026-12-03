// src/server/assets/disposals/asset-disposals.ts
// Baja de un equipo (AGENTS.md §2.12, decisión 2026-12-03): TI la pide con motivo para un equipo en almacén y la
// aprueba solo Administración, nunca quien la pidió; aprobada, el equipo pasa a BAJA con su movimiento (regla 6).
import { canTransitionAsset } from "@/domain/assets/asset-state-machine";
import { recordAudit } from "@/server/audit/record-audit";
import { canDecideAssetDisposal } from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { AssetRuleError } from "../asset-errors";
import { type LockedAsset, lockAsset } from "../lock-asset";

export async function requestAssetDisposal(
  tx: Tx,
  actorId: string,
  data: { assetId: string; reason: string },
): Promise<{ id: string; number: number }> {
  const asset = await lockAsset(tx, data.assetId);
  if (!canTransitionAsset(asset.status, "BAJA"))
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} debe estar en un almacén para darlo de baja.`,
    );
  const pending = await tx.assetDisposal.findFirst({
    where: { assetId: asset.id, status: "PENDIENTE" },
  });
  if (pending)
    throw new AssetRuleError(
      "CONFLICT",
      `${asset.tag} ya tiene una baja pendiente (N.º ${pending.number}).`,
    );
  const disposal = await tx.assetDisposal.create({
    data: { assetId: asset.id, reason: data.reason, requestedById: actorId },
  });
  await recordAudit(tx, {
    actorId,
    entity: "activos.solicitud_baja",
    entityId: disposal.id,
    action: "CREAR",
    after: data,
  });
  const admins = await tx.userRole.findMany({
    where: { role: { code: "ADMINISTRACION" }, user: { isActive: true } },
    select: { userId: true },
  });
  await notify(tx, {
    event: "ACTIVO_BAJA",
    userIds: admins.map((a) => a.userId).filter((id) => id !== actorId),
    title: `Baja de ${asset.tag} por aprobar`,
    body: `TI pide dar de baja ${asset.tag}: «${data.reason}».`,
    link: "/activos/bajas",
  });
  return { id: disposal.id, number: disposal.number };
}

export async function decideAssetDisposal(
  tx: Tx,
  user: SessionUser,
  data: { disposalId: string; approve: boolean; comment: string | null },
  now: Date,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM activos.solicitud_baja WHERE id = ${data.disposalId}::uuid FOR UPDATE`;
  const disposal = await tx.assetDisposal.findUnique({
    where: { id: data.disposalId },
  });
  if (!disposal || disposal.status !== "PENDIENTE")
    throw new AssetRuleError("INVALID_STATE", "Esa baja ya fue decidida.");
  if (!canDecideAssetDisposal(user, { requestedById: disposal.requestedById }))
    throw new AssetRuleError(
      "VALIDATION",
      "La baja la aprueba Administración, y nunca quien la pidió.",
    );
  if (!data.approve && !data.comment)
    throw new AssetRuleError("VALIDATION", "Escribe el motivo del rechazo.");
  const asset = await lockAsset(tx, disposal.assetId);
  if (data.approve) await disposeAsset(tx, asset, user.id, disposal.reason);
  await tx.assetDisposal.update({
    where: { id: disposal.id },
    data: {
      status: data.approve ? "APROBADA" : "RECHAZADA",
      decidedById: user.id,
      decidedAt: now,
      decisionComment: data.comment,
    },
  });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "activos.solicitud_baja",
    entityId: disposal.id,
    action: data.approve ? "APROBAR" : "RECHAZAR",
    after: { comment: data.comment },
  });
  await notify(tx, {
    event: "ACTIVO_BAJA",
    userIds: [disposal.requestedById],
    title: `Baja de ${asset.tag} ${data.approve ? "aprobada" : "rechazada"}`,
    body: data.approve
      ? `${asset.tag} quedó dado de baja.`
      : `Motivo: «${data.comment}».`,
    link: `/activos/${asset.id}`,
  });
}

async function disposeAsset(
  tx: Tx,
  asset: LockedAsset,
  actorId: string,
  reason: string,
) {
  if (!canTransitionAsset(asset.status, "BAJA"))
    throw new AssetRuleError(
      "INVALID_STATE",
      `${asset.tag} ya no está en un almacén; no se puede dar de baja.`,
    );
  const operation = await tx.assetOperation.create({
    data: { kind: "BAJA", actorId, reason },
  });
  await tx.assetMovement.create({
    data: {
      operationId: operation.id,
      kind: "BAJA",
      assetId: asset.id,
      fromWarehouseId: asset.warehouseId,
    },
  });
  await tx.asset.update({ where: { id: asset.id }, data: { status: "BAJA" } });
}
