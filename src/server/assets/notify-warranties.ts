// src/server/assets/notify-warranties.ts
// Job assets.warranty-notify: avisa a TI los activos cuya garantía cruza un umbral de activos.aviso_garantia_dias,
// una vez por activo, umbral y fecha de fin, en un solo aviso por persona (AGENTS.md §2.12, decisión 2026-12-10).
import {
  type DueWarrantyNotice,
  dueWarrantyNotices,
} from "@/domain/assets/due-warranty-notices";
import { toAssetDescription } from "@/domain/assets/to-asset-description";
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { Clock } from "@/domain/clock";
import { addDays } from "@/domain/dashboards/renewals";
import type { PrismaClient } from "@/generated/prisma/client";
import { notify } from "@/server/notifications/notify";
import { getIntListParameter } from "@/server/parameters";
import {
  loadWarrantyAssets,
  type WarrantyAssetRow,
} from "./load-warranty-assets";
import { itStaffIds } from "./requests/request-people";

export const WARRANTY_DAYS_PARAMETER = "activos.aviso_garantia_dias";
const DEFAULT_DAYS = [60, 15];
const MAX_LISTED = 10;

type DueWarranty = DueWarrantyNotice<WarrantyAssetRow>;

export type NotifyWarrantiesResult = { assets: number; recipients: number };

export async function notifyWarranties(
  db: PrismaClient,
  clock: Clock,
): Promise<NotifyWarrantiesResult> {
  const today = toBusinessDate(clock.now());
  const thresholds = await getIntListParameter(
    WARRANTY_DAYS_PARAMETER,
    DEFAULT_DAYS,
    db,
  );
  const until = addDays(today, Math.max(...thresholds));
  const due = dueWarrantyNotices(
    await loadWarrantyAssets(db, today, until),
    thresholds,
    today,
  );
  if (due.length === 0) return { assets: 0, recipients: 0 };
  return db.$transaction(async (tx) => {
    const recipients = await itStaffIds(tx);
    // POR QUÉ: sin nadie en TI no se marca como avisado; el aviso sale cuando haya a quién (§2.12).
    if (recipients.length === 0) return { assets: 0, recipients: 0 };
    // TRAMPA: skipDuplicates hace idempotente un reintento del job que corrió a medias.
    await tx.warrantyNotice.createMany({
      data: due.flatMap(({ asset, markDays }) =>
        markDays.map((days) => ({
          assetId: asset.id,
          days,
          warrantyUntil: new Date(`${asset.warrantyUntil}T00:00:00Z`),
        })),
      ),
      skipDuplicates: true,
    });
    await notify(tx, {
      event: "ACTIVO_GARANTIA",
      userIds: recipients,
      ...toNotice(due),
    });
    return { assets: due.length, recipients: recipients.length };
  });
}

function toNotice(due: readonly DueWarranty[]) {
  const lines = due.map(({ asset, daysLeft }) => {
    const what = [asset.tag, toAssetDescription(asset)].filter(Boolean);
    return `${what.join(" ")} (${asset.holder}) hasta ${toDayText(asset.warrantyUntil)}, ${toDaysText(daysLeft)}`;
  });
  const rest = lines.length - MAX_LISTED;
  const listed = lines.slice(0, MAX_LISTED).join("; ");
  const [first] = due;
  return {
    title:
      due.length === 1
        ? `${first.asset.tag}: la garantía vence ${toDaysText(first.daysLeft)}`
        : `${due.length} garantías de activos por vencer`,
    body: `${rest > 0 ? `${listed} y ${rest} más` : listed}. Revisa si conviene extenderlas o planificar el reemplazo.`,
    link: due.length === 1 ? `/activos/${first.asset.id}` : "/activos",
  };
}

function toDaysText(daysLeft: number): string {
  if (daysLeft === 0) return "hoy";
  return `en ${daysLeft} ${daysLeft === 1 ? "día" : "días"}`;
}

function toDayText(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}
