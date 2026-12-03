// src/server/authz/scope-asset-query.ts
// Filtros de visibilidad del inventario de activos (AGENTS.md §2.9 «Activos», §2.12): activos, piezas,
// existencias por cantidad y movimientos del libro.
// REGLA: todo listado de activos pasa por aquí (regla 7).
import type { Prisma } from "@/generated/prisma/client";
import { canSeeAllAssets } from "./asset-permissions";
import { areaIdsWithRole, isCustomerAccount, type SessionUser } from "./roles";

const NO_ONE: Prisma.UserProfileWhereInput = { userId: { in: [] } };

// REGLA: cada quien ve lo suyo; el gerente de área, además lo de las personas de sus áreas (miembros por rol).
export function scopeAssetCustodianQuery(
  user: SessionUser,
): Prisma.UserProfileWhereInput {
  if (isCustomerAccount(user) || user.roles.length === 0) return NO_ONE;
  const managed = areaIdsWithRole(user, "GERENTE_AREA");
  if (managed.length === 0) return { userId: user.id };
  return {
    OR: [{ userId: user.id }, { roles: { some: { areaId: { in: managed } } } }],
  };
}

// TRAMPA: lo que está en un almacén solo lo ven quienes ven todo; el resto, por su custodio.
export function scopeAssetQuery(user: SessionUser): Prisma.AssetWhereInput {
  if (canSeeAllAssets(user)) return {};
  return { custodian: scopeAssetCustodianQuery(user) };
}

export function scopeAssetComponentQuery(
  user: SessionUser,
): Prisma.AssetComponentWhereInput {
  if (canSeeAllAssets(user)) return {};
  return { asset: scopeAssetQuery(user) };
}

export function scopeAssetHoldingQuery(
  user: SessionUser,
): Prisma.AssetHoldingWhereInput {
  if (canSeeAllAssets(user)) return {};
  return { custodian: scopeAssetCustodianQuery(user) };
}

// POR QUÉ: el recorrido de una pieza muestra solo sus pasos por equipos o personas visibles; así no revela
// los equipos de otras áreas por los que pasó antes.
export function scopeAssetMovementQuery(
  user: SessionUser,
): Prisma.AssetMovementWhereInput {
  if (canSeeAllAssets(user)) return {};
  const assets = scopeAssetQuery(user);
  const people = scopeAssetCustodianQuery(user);
  return {
    OR: [
      { asset: assets },
      { fromAsset: assets },
      { toAsset: assets },
      { fromCustodian: people },
      { toCustodian: people },
    ],
  };
}

// REGLA: cada quien ve las que pidió o las que son para él; el gerente, las de las personas de sus áreas; quienes
// ven todos los activos, todas (§2.12).
export function scopeAssetRequestQuery(
  user: SessionUser,
): Prisma.AssetRequestWhereInput {
  if (canSeeAllAssets(user)) return {};
  const people = scopeAssetCustodianQuery(user);
  return {
    OR: [{ requesterId: user.id }, { beneficiary: people }],
  };
}

const NO_TRANSFER: Prisma.AssetTransferWhereInput = { id: { in: [] } };
const NO_DISPOSAL: Prisma.AssetDisposalWhereInput = { id: { in: [] } };

// REGLA: traspasos y bajas son de la operación de TI; los ven quienes ven todos los activos (§2.12).
export function scopeAssetTransferQuery(
  user: SessionUser,
): Prisma.AssetTransferWhereInput {
  return canSeeAllAssets(user) ? {} : NO_TRANSFER;
}

export function scopeAssetDisposalQuery(
  user: SessionUser,
): Prisma.AssetDisposalWhereInput {
  return canSeeAllAssets(user) ? {} : NO_DISPOSAL;
}
