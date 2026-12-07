// src/features/sales-control/queries/editor-header.ts
// Convierte una versión de CV en la cabecera de presentación del editor (fechas como texto, TC con 2+ decimales).
import { toCvVersionLabel } from "@/domain/sales-control/cv-code";
import type { Prisma } from "@/generated/prisma/client";
import { parseCustomerSnapshot } from "../customer-snapshot";
import type { CvEditorHeader } from "../types";

type CvBase = {
  id: string;
  code: string;
  isOpeningBalance: boolean;
  city: { name: string };
  customerId: string;
  customer: { name: string; taxId: string | null; address: string | null };
};
type VersionRow = Prisma.CvVersionGetPayload<{
  include: {
    sellers: { select: { userId: true } };
    presales: { select: { userId: true } };
    postsales: { select: { userId: true } };
    fxAdjustedBy: { select: { user: { select: { name: true } } } };
  };
}>;

const toDateInput = (date: Date | null) =>
  date ? date.toISOString().slice(0, 10) : "";

// REGLA: el TC se muestra con 2 decimales salvo que tenga más (AGENTS.md §15.4).
const toFxText = (rate: {
  decimalPlaces: () => number;
  toFixed: (dp: number) => string;
}) => rate.toFixed(Math.max(2, rate.decimalPlaces()));

export function toEditorHeader(
  cv: CvBase,
  version: VersionRow,
): CvEditorHeader {
  return {
    cvId: cv.id,
    versionId: version.id,
    code: cv.code,
    isOpeningBalance: cv.isOpeningBalance,
    versionLabel: toCvVersionLabel(cv.code, version.number),
    status: version.status,
    cityName: cv.city.name,
    customerId: cv.customerId,
    customerName: cv.customer.name,
    customerTaxId: cv.customer.taxId ?? "",
    customerAddress: cv.customer.address ?? "",
    title: version.title,
    issuedOn: toDateInput(version.issuedOn),
    sellerIds: version.sellers.map((s) => s.userId),
    presalesIds: version.presales.map((p) => p.userId),
    postsalesIds: version.postsales.map((p) => p.userId),
    mainTechnologyId: version.mainTechnologyId,
    serviceTypeId: version.serviceTypeId,
    isNewTechnology: version.isNewTechnology,
    snapshot: parseCustomerSnapshot(version.customerSnapshot),
    endCustomerId: version.endCustomerId,
    customerPoNumber: version.customerPoNumber ?? "",
    customerPoDate: toDateInput(version.customerPoDate),
    paymentTerms: version.paymentTerms ?? "",
    isForeignPayment: version.isForeignPayment,
    deliveryOn: toDateInput(version.deliveryOn),
    notes: version.notes ?? "",
    costFxRate: toFxText(version.costFxRate),
    saleFxRate: toFxText(version.saleFxRate),
    officialFxRate: version.officialFxRate
      ? toFxText(version.officialFxRate)
      : null,
    fxAdjustment:
      version.fxAdjustedAt && version.fxAdjustedBy
        ? {
            byName: version.fxAdjustedBy.user.name,
            at: version.fxAdjustedAt.toISOString(),
          }
        : null,
    revision: version.updatedAt.toISOString(),
  };
}
