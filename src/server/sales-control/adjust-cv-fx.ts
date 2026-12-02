// src/server/sales-control/adjust-cv-fx.ts
// Ajuste del TC de costo y de venta por Administración en cualquier estado: guarda quién y cuándo, lo audita y lo
// lleva a la versión posterior aún sin aprobar (AGENTS.md §2.3, decisión 2026-12-02).
import { Prisma } from "@/generated/prisma/client";
import { recordAudit } from "@/server/audit/record-audit";
import type { Tx } from "@/server/db";
import { findFollowingVersion } from "./find-following-version";

type FxAdjustment = {
  versionId: string;
  cvId: string;
  costFxRate: string;
  saleFxRate: string;
  actorId: string;
};

const RATES = ["costFxRate", "saleFxRate"] as const;

export async function adjustCvFx(tx: Tx, change: FxAdjustment): Promise<void> {
  const before = await tx.cvVersion.findUniqueOrThrow({
    where: { id: change.versionId },
    select: { costFxRate: true, saleFxRate: true },
  });
  const changed = RATES.filter(
    (rate) => !before[rate].equals(new Prisma.Decimal(change[rate])),
  );
  if (changed.length === 0) return;
  const patch = Object.fromEntries(changed.map((rate) => [rate, change[rate]]));
  await tx.cvVersion.update({
    where: { id: change.versionId },
    data: {
      ...patch,
      fxAdjustedAt: new Date(),
      fxAdjustedById: change.actorId,
    },
  });
  await recordAudit(tx, {
    actorId: change.actorId,
    entity: "cv.version",
    entityId: change.versionId,
    action: "AJUSTE_TC",
    before: Object.fromEntries(
      changed.map((rate) => [rate, before[rate].toString()]),
    ),
    after: patch,
  });
  await copyToFollowing(tx, change, before, changed);
}

// POR QUÉ: la versión siguiente recibe el TC nuevo solo donde conservaba el anterior; si su comercial ya lo cambió,
// se respeta (el ajuste no pisa una decisión posterior).
async function copyToFollowing(
  tx: Tx,
  change: FxAdjustment,
  before: Record<(typeof RATES)[number], Prisma.Decimal>,
  changed: readonly (typeof RATES)[number][],
) {
  const following = await findFollowingVersion(
    tx,
    change.cvId,
    change.versionId,
  );
  if (!following) return;
  const target = await tx.cvVersion.findUniqueOrThrow({
    where: { id: following.id },
    select: { costFxRate: true, saleFxRate: true },
  });
  const carried = changed.filter((rate) => target[rate].equals(before[rate]));
  if (carried.length === 0) return;
  await tx.cvVersion.update({
    where: { id: following.id },
    data: {
      ...Object.fromEntries(carried.map((rate) => [rate, change[rate]])),
      fxAdjustedAt: new Date(),
      fxAdjustedById: change.actorId,
    },
  });
}
