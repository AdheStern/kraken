// src/features/assets/queries/list-assets.ts
// Activos visibles para el usuario con su configuración y quién o dónde los tiene (AGENTS.md §2.12).
// REGLA: pasa por scopeAssetQuery (regla 7); sin costos de compra.
import { toAssetDescription } from "@/domain/assets/to-asset-description";

import { toConfigurationSummary } from "@/domain/assets/to-configuration-summary";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { AssetListRow } from "../types";

const LIMIT = 200;

export async function listAssets(
  user: SessionUser,
  search: string,
  onlyOwn = false,
): Promise<AssetListRow[]> {
  const rows = await prisma.asset.findMany({
    where: {
      AND: [
        scopeAssetQuery(user),
        toSearch(search.trim()),
        onlyOwn ? { custodianId: user.id } : {},
      ],
    },
    orderBy: { tag: "asc" },
    take: LIMIT,
    select: {
      id: true,
      tag: true,
      brand: { select: { name: true } },
      model: true,
      capacityGb: true,
      hostname: true,
      status: true,
      condition: true,
      isDomainJoined: true,
      category: { select: { name: true } },
      warehouse: { select: { name: true } },
      custodian: { select: { user: { select: { name: true } } } },
      components: {
        select: {
          model: true,
          capacityGb: true,
          componentType: { select: { code: true } },
        },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    tag: row.tag,
    categoryName: row.category.name,
    description: toAssetDescription(row),
    configuration: toConfigurationSummary(
      row.components.map((c) => ({
        typeCode: c.componentType.code,
        model: c.model,
        capacityGb: c.capacityGb,
      })),
    ),
    status: row.status,
    condition: row.condition,
    hostname: row.hostname,
    placeLabel: row.custodian?.user.name ?? row.warehouse?.name ?? "—",
    isDomainJoined: row.isDomainJoined,
  }));
}

function toSearch(text: string): Prisma.AssetWhereInput {
  if (!text) return {};
  const contains = { contains: text, mode: "insensitive" as const };
  return {
    OR: [
      { tag: contains },
      { serial: contains },
      { brand: { name: contains } },
      { model: contains },
      { hostname: contains },
      { custodian: { user: { name: contains } } },
      { components: { some: { serial: contains } } },
    ],
  };
}
