// src/domain/assets/due-warranty-notices.ts
// Qué activos deben avisarse a TI porque su garantía cruza un umbral de días del parámetro
// activos.aviso_garantia_dias (job assets.warranty-notify, AGENTS.md §2.12, decisión 2026-12-10).
import { daysUntil } from "@/domain/dashboards/renewals";
import { dueRenewalWarning } from "@/domain/sales-control/renewal-warnings";

export type WarrantyAsset = {
  id: string;
  status: string;
  warrantyUntil: string | null;
  // Umbrales ya avisados para esta misma fecha de fin de garantía.
  sentDays: readonly number[];
};

export type DueWarrantyNotice<T extends WarrantyAsset> = {
  asset: T;
  daysLeft: number;
  markDays: number[];
};

// REGLA: como las renovaciones (§2.1), se avisa el umbral más cercano ya cruzado y se dan por avisados los mayores;
// una garantía ya vencida (días negativos) no se avisa, para no llenar la bandeja con la carga inicial del parque.
export function dueWarrantyNotices<T extends WarrantyAsset>(
  assets: readonly T[],
  thresholds: readonly number[],
  today: string,
): DueWarrantyNotice<T>[] {
  return assets.flatMap((asset) => {
    if (asset.status === "BAJA" || asset.warrantyUntil === null) return [];
    const daysLeft = daysUntil(today, asset.warrantyUntil);
    const due = dueRenewalWarning(daysLeft, thresholds, asset.sentDays);
    return due ? [{ asset, daysLeft, markDays: due.markDays }] : [];
  });
}
