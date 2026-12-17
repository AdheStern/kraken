// src/features/assets/queries/get-asset-detail.ts
// Ficha de un activo: datos, ficha de TI, ranuras con sus piezas y línea de tiempo (AGENTS.md §2.12).
// REGLA: el activo pasa por scopeAssetQuery y el libro por scopeAssetMovementQuery (regla 7); el costo de compra
// solo viaja a quien lo ve (canSeeAssetCosts, regla 12).

import { formatDistanceToNowStrict } from "date-fns";
import { es } from "date-fns/locale";
import { z } from "zod";
import { compareReportedHardware } from "@/domain/assets/compare-reported-hardware";
import { toDefenderHealth } from "@/domain/assets/device-sync/defender-health";
import { toAssetDescription } from "@/domain/assets/to-asset-description";
import { toConfigurationSummary } from "@/domain/assets/to-configuration-summary";
import { canSeeAssetCosts } from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { AssetDetail } from "../types";
import { loadAssetTimeline } from "./load-asset-timeline";
import { readDefenderStatus } from "./read-defender-status";
import { toAnatomySlots } from "./to-anatomy-slots";

export async function getAssetDetail(
  user: SessionUser,
  id: string,
): Promise<AssetDetail | null> {
  // TRAMPA: un id que no es uuid (un enlace mal copiado) haría fallar la consulta en vez de dar 404.
  if (!z.uuid().safeParse(id).success) return null;
  const asset = await prisma.asset.findFirst({
    where: { AND: [scopeAssetQuery(user), { id }] },
    include: {
      brand: { select: { name: true } },
      category: {
        include: { slots: { include: { componentType: true } } },
      },
      warehouse: { select: { name: true } },
      custodian: { select: { cityId: true, user: { select: { name: true } } } },
      components: { include: { componentType: true } },
    },
  });
  if (!asset) return null;
  const defender = readDefenderStatus(asset.defenderStatus);
  const pieces = asset.components.map((c) => ({
    id: c.id,
    typeCode: c.componentType.code,
    typeName: c.componentType.name,
    model: c.model,
    capacityGb: c.capacityGb,
    serial: c.serial,
  }));
  return {
    id: asset.id,
    tag: asset.tag,
    categoryName: asset.category.name,
    description: toAssetDescription(asset),
    serial: asset.serial,
    status: asset.status,
    condition: asset.condition,
    placeLabel: asset.custodian?.user.name ?? asset.warehouse?.name ?? "—",
    isAssigned: asset.custodianId !== null,
    custodianId: asset.custodianId,
    custodianCityId: asset.custodian?.cityId ?? null,
    isReceiptConfirmed: asset.receiptConfirmedAt !== null,
    configuration: toConfigurationSummary(pieces),
    purchasedOn: asset.purchasedOn?.toISOString().slice(0, 10) ?? null,
    warrantyUntil: asset.warrantyUntil?.toISOString().slice(0, 10) ?? null,
    purchaseCostUsd: canSeeAssetCosts(user)
      ? (asset.purchaseCostUsd?.toFixed(2) ?? null)
      : null,
    itProfile: asset.category.hasItProfile
      ? {
          hostname: asset.hostname,
          operatingSystem: asset.operatingSystem,
          osVersion: asset.osVersion,
          isDomainJoined: asset.isDomainJoined,
          domain: asset.domain,
          isDiskEncrypted: asset.isDiskEncrypted,
          antivirus: asset.antivirus,
          notes: asset.notes,
        }
      : null,
    itSync: asset.category.hasItProfile
      ? {
          source: asset.profileSource,
          readAgo: ago(asset.profileReadAt),
          isCompliant: asset.isCompliant,
          lastSeenAgo: ago(asset.lastSeenAt),
          hardware:
            asset.profileSource === "INTUNE"
              ? {
                  manufacturer: asset.reportedManufacturer,
                  model: asset.reportedModel,
                  comparison: compareReportedHardware(
                    {
                      memoryMb: asset.reportedMemoryMb,
                      storageGb: asset.reportedStorageGb,
                    },
                    pieces,
                  ),
                }
              : null,
          defender: defender
            ? {
                ...toDefenderHealth(defender),
                lastScanAgo: ago(
                  defender.lastQuickScanAt
                    ? new Date(defender.lastQuickScanAt)
                    : null,
                ),
              }
            : null,
        }
      : null,
    slots: toAnatomySlots(asset.category.slots, pieces),
    timeline: await loadAssetTimeline(user, asset.id),
  };
}

function ago(at: Date | null): string | null {
  return at
    ? formatDistanceToNowStrict(at, { locale: es, addSuffix: true })
    : null;
}
