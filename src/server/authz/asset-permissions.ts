// src/server/authz/asset-permissions.ts
// Permisos del inventario de activos (AGENTS.md §2.9 «Activos», §2.12): ver todo, ver costos de compra, operar,
// pedir activos y decidir solicitudes y bajas.
import {
  areaIdsWithRole,
  hasRole,
  isCustomerAccount,
  type SessionUser,
  seesEverything,
} from "./roles";

export function canSeeAllAssets(user: SessionUser): boolean {
  return (
    seesEverything(user) ||
    hasRole(user, "TI_ACTIVOS") ||
    hasRole(user, "ADMINISTRACION")
  );
}

// Ve activos de otras personas (todos, o los de su área como gerente): para él «Equipos» no es solo lo suyo.
export function canSeeOthersAssets(user: SessionUser): boolean {
  return (
    canSeeAllAssets(user) || areaIdsWithRole(user, "GERENTE_AREA").length > 0
  );
}

// REGLA: el costo de compra es dato de costo; TI no lo ve (decisión 2026-12-02), el ingeniero nunca (regla 12).
export function canSeeAssetCosts(user: SessionUser): boolean {
  return seesEverything(user) || hasRole(user, "ADMINISTRACION");
}

export function canOperateAssets(user: SessionUser): boolean {
  return hasRole(user, "TI_ACTIVOS");
}

// Todo el personal con al menos un rol tiene «Mis activos» y pide equipos; la cuenta de un cliente no.
export function canRequestAssets(user: SessionUser): boolean {
  return user.roles.length > 0 && !isCustomerAccount(user);
}

// REGLA: decide el gerente de un área del beneficiario o el GG; nunca el propio beneficiario (§2.12).
export function canDecideAssetRequest(
  user: SessionUser,
  request: { beneficiaryId: string; beneficiaryAreaIds: readonly string[] },
): boolean {
  if (request.beneficiaryId === user.id) return false;
  if (hasRole(user, "GERENTE_GENERAL")) return true;
  const managed = areaIdsWithRole(user, "GERENTE_AREA");
  return request.beneficiaryAreaIds.some((areaId) => managed.includes(areaId));
}

// [CONFIRMAR] la baja la aprueba Administración; quien la pidió no la decide (§2.12).
export function canDecideAssetDisposal(
  user: SessionUser,
  request: { requestedById: string },
): boolean {
  return request.requestedById !== user.id && hasRole(user, "ADMINISTRACION");
}

// REGLA: el costo de compra lo registran Administración, que compra, y el GG; Desarrollo de Negocios lo ve sin
// decidir y TI no lo ve (decisión 2026-12-03).
export function canEditAssetCosts(user: SessionUser): boolean {
  return hasRole(user, "ADMINISTRACION") || hasRole(user, "GERENTE_GENERAL");
}
