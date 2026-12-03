// src/features/dashboards/queries/get-assets-dashboard.ts
// Carga el parque de activos y las solicitudes pendientes para el tablero de activos (AGENTS.md §2.12, §6); los
// indicadores los calcula summarizeAssetFleet. REGLA: pasa por scopeAssetQuery y scopeAssetRequestQuery (regla 7).
import { toBusinessDate } from "@/domain/calendar/business-date";
import {
  type FleetSummary,
  summarizeAssetFleet,
} from "@/domain/dashboards/asset-fleet";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetQuery,
  scopeAssetRequestQuery,
} from "@/server/authz/scope-asset-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";

export async function getAssetsDashboard(
  user: SessionUser,
): Promise<FleetSummary> {
  const [assets, requests] = await Promise.all([
    prisma.asset.findMany({
      where: scopeAssetQuery(user),
      select: {
        status: true,
        purchasedOn: true,
        warrantyUntil: true,
        isDomainJoined: true,
        isDiskEncrypted: true,
        profileSource: true,
        isCompliant: true,
        lastSeenAt: true,
        custodianId: true,
        receiptConfirmedAt: true,
        category: { select: { name: true, hasItProfile: true } },
        warehouse: { select: { city: { select: { name: true } } } },
        custodian: { select: { city: { select: { name: true } } } },
      },
    }),
    prisma.assetRequest.findMany({
      where: { AND: [scopeAssetRequestQuery(user), { status: "PENDIENTE" }] },
      select: { createdAt: true },
    }),
  ]);
  const day = (value: Date | null) => value?.toISOString().slice(0, 10) ?? null;
  return summarizeAssetFleet(
    assets.map((a) => ({
      status: a.status,
      categoryName: a.category.name,
      cityName: a.custodian?.city?.name ?? a.warehouse?.city?.name ?? null,
      hasItProfile: a.category.hasItProfile,
      isDomainJoined: a.isDomainJoined,
      isDiskEncrypted: a.isDiskEncrypted,
      profileSource: a.profileSource,
      isCompliant: a.isCompliant,
      purchasedOn: day(a.purchasedOn),
      warrantyUntil: day(a.warrantyUntil),
      lastSeenOn: a.lastSeenAt ? toBusinessDate(a.lastSeenAt) : null,
      isReceiptPending: a.custodianId !== null && a.receiptConfirmedAt === null,
    })),
    requests.map((r) => toBusinessDate(r.createdAt)),
    toBusinessDate(systemClock.now()),
  );
}
