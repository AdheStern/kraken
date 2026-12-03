// src/features/assets/queries/list-holdings.ts
// Existencias de accesorios por cantidad (cables, mouse…) en cada almacén y con cada persona (AGENTS.md §2.12).
// REGLA: pasa por scopeAssetHoldingQuery (regla 7): cada quien ve lo suyo; TI y gerencia, todo.
import type { SessionUser } from "@/server/authz/roles";
import { scopeAssetHoldingQuery } from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { HoldingRow } from "../types";

export async function listHoldings(
  user: SessionUser,
  onlyOwn = false,
): Promise<HoldingRow[]> {
  const rows = await prisma.assetHolding.findMany({
    where: {
      AND: [
        scopeAssetHoldingQuery(user),
        { quantity: { gt: 0 } },
        onlyOwn ? { custodianId: user.id } : {},
      ],
    },
    select: {
      id: true,
      quantity: true,
      category: { select: { name: true } },
      warehouse: { select: { name: true } },
      custodian: { select: { user: { select: { name: true } } } },
    },
    orderBy: [{ category: { name: "asc" } }],
  });
  return rows.map((row) => ({
    id: row.id,
    categoryName: row.category.name,
    placeName: row.custodian?.user.name ?? row.warehouse?.name ?? "—",
    isPerson: row.custodian !== null,
    quantity: row.quantity,
  }));
}
