// src/features/assets/queries/get-request-options.ts
// Opciones para pedir y atender solicitudes de activos (AGENTS.md §2.12): para quién (uno mismo o, el gerente, su
// gente), qué tipo de equipo, los equipos a nombre de esas personas y, para TI, lo que hay en los almacenes.
// REGLA: las personas y sus equipos pasan por scopeAssetCustodianQuery y scopeAssetQuery (regla 7).
import { canOperateAssets } from "@/server/authz/asset-permissions";
import type { SessionUser } from "@/server/authz/roles";
import {
  scopeAssetCustodianQuery,
  scopeAssetQuery,
} from "@/server/authz/scope-asset-query";
import { prisma } from "@/server/db";
import type { RequestOptions } from "../types";

export async function getRequestOptions(
  user: SessionUser,
): Promise<RequestOptions> {
  const [people, categories, held, stock, warehouses] = await Promise.all([
    prisma.userProfile.findMany({
      where: {
        AND: [
          scopeAssetCustodianQuery(user),
          { isActive: true, customerId: null },
        ],
      },
      select: { userId: true, user: { select: { name: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.assetCategory.findMany({
      where: { isActive: true, tracking: "UNIDAD" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.asset.findMany({
      where: { AND: [scopeAssetQuery(user), { status: "ASIGNADO" }] },
      select: {
        id: true,
        tag: true,
        brand: { select: { name: true } },
        model: true,
        custodianId: true,
      },
      orderBy: { tag: "asc" },
    }),
    canOperateAssets(user)
      ? prisma.asset.findMany({
          where: {
            status: "EN_ALMACEN",
            warehouse: { kind: "GENERAL", isActive: true },
          },
          select: {
            id: true,
            tag: true,
            brand: { select: { name: true } },
            model: true,
            categoryId: true,
            warehouse: { select: { name: true } },
          },
          orderBy: { tag: "asc" },
        })
      : Promise.resolve([]),
    prisma.assetWarehouse.findMany({
      where: { kind: "GENERAL", isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  const label = (a: {
    tag: string;
    brand: { name: string } | null;
    model: string | null;
  }) =>
    [a.tag, [a.brand?.name, a.model].filter(Boolean).join(" ")]
      .filter(Boolean)
      .join(" · ");
  return {
    people: people.map((p) => ({
      id: p.userId,
      label: p.userId === user.id ? `${p.user.name} (yo)` : p.user.name,
    })),
    categories: categories.map((c) => ({ id: c.id, label: c.name })),
    heldAssets: held.map((a) => ({
      id: a.id,
      label: label(a),
      custodianId: a.custodianId ?? "",
    })),
    stock: stock.map((a) => ({
      id: a.id,
      label: label(a),
      hint: a.warehouse?.name,
      categoryId: a.categoryId,
    })),
    warehouses: warehouses.map((w) => ({ id: w.id, label: w.name })),
  };
}
