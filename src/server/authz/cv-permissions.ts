// src/server/authz/cv-permissions.ts
// Permisos sobre un CV concreto (AGENTS.md §2.9): crear, editar el borrador, ver costos, exportar y aprobar.
// Funciones puras sobre los roles del usuario y los datos mínimos del CV; cada fila de §2.9 tiene su test.
import {
  areaIdsWithRole,
  hasRole,
  type SessionUser,
  seesEverything,
} from "./roles";

export type CvAccessFacts = {
  createdById: string;
  sellerIds: readonly string[];
  presalesIds: readonly string[];
  lineAreaIds: readonly string[];
};

// REGLA: el listado de CV es de quien tiene un rol que ve CV (§2.9 "CV: ver"); el ingeniero ve los de sus
// tickets desde el ticket, sin listado (regla 12).
export function canListCvs(user: SessionUser): boolean {
  return (
    seesEverything(user) ||
    hasRole(user, "GERENTE_AREA") ||
    hasRole(user, "COMERCIAL") ||
    hasRole(user, "PREVENTA") ||
    hasRole(user, "ADMINISTRACION")
  );
}

export function canCreateCv(user: SessionUser): boolean {
  return (
    hasRole(user, "COMERCIAL") ||
    hasRole(user, "GERENTE_AREA") ||
    hasRole(user, "GERENTE_GENERAL")
  );
}

// REGLA: aprueban el gerente general y los gerentes de área; nadie más tiene bandeja de aprobaciones (§2.9).
export function canApproveCvs(user: SessionUser): boolean {
  return (
    hasRole(user, "GERENTE_GENERAL") ||
    areaIdsWithRole(user, "GERENTE_AREA").length > 0
  );
}

// REGLA: comercial y gerente de área editan sus propios borradores; el GG, todos (§2.9).
export function canEditCvDraft(user: SessionUser, cv: CvAccessFacts): boolean {
  if (hasRole(user, "GERENTE_GENERAL")) return true;
  const canEditOwn =
    hasRole(user, "COMERCIAL") || hasRole(user, "GERENTE_AREA");
  return canEditOwn && isOwnCv(user, cv);
}

// REGLA: el contenido del borrador (cabecera, TC, líneas y leasing) lo editan además Administración, en cualquier
// CV; enviar, anular y crear una versión nueva siguen en canEditCvDraft (decisión 2026-12-02).
export function canEditCvDraftContent(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return hasRole(user, "ADMINISTRACION") || canEditCvDraft(user, cv);
}

// REGLA: Administración ajusta el TC de costo y el de venta en cualquier estado, porque factura; el
// ajuste queda con quién y cuándo (§2.3, decisión 2026-12-02).
export function canAdjustCvFx(user: SessionUser): boolean {
  return hasRole(user, "ADMINISTRACION");
}

// REGLA: la cabecera (salvo el TC de costo y el de venta) la corrigen en cualquier estado el GG, el gerente de un
// área con una línea en el CV y Administración (§2.3, decisión 2026-11-03).
export function canEditCvHeaderAnyState(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  if (hasRole(user, "GERENTE_GENERAL") || hasRole(user, "ADMINISTRACION"))
    return true;
  const managedAreaIds = areaIdsWithRole(user, "GERENTE_AREA");
  return cv.lineAreaIds.some((areaId) => managedAreaIds.includes(areaId));
}

// REGLA: GROSS UP y RET DIMA de las líneas los corrigen en cualquier estado Administración y las gerencias (GG y
// gerente de un área con una línea en el CV), siempre que vean los costos de la versión (§2.3, decisión 2026-11-16).
export function canEditCvWithholdings(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return canEditCvHeaderAnyState(user, cv) && canSeeCvCosts(user, cv);
}

// REGLA: el precio final del total lo fijan Administración y el GG en cualquier versión y estado; Desarrollo de
// Negocios ve todo pero no decide (decisión 2026-11-19).
export function canSetCvFinalPrice(user: SessionUser): boolean {
  return hasRole(user, "GERENTE_GENERAL") || hasRole(user, "ADMINISTRACION");
}

// REGLA: los datos posventa de la versión aprobada (observaciones, PO#, activación, seriales) los completan
// quienes editan el borrador y Administración (§2.3, decisión 2026-11-03).
export function canEditPostSaleDetails(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return canEditCvDraftContent(user, cv);
}

// REGLA: el rango de activación de las licencias lo completan en cualquier estado (salvo ANULADA, que valida la
// action) quienes editan algo del CV: el borrador, los datos posventa o la cabecera (§2.3, decisión 2026-11-27).
export function canEditCvActivation(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return canEditPostSaleDetails(user, cv) || canEditCvHeaderAnyState(user, cv);
}

// REGLA: el N° de factura y el cobro de cada línea los llevan Administración y el GG en cualquier estado salvo
// ANULADA, que valida la action; todos los que ven el CV los ven (decisión 2026-12-02).
export function canEditCvBilling(user: SessionUser): boolean {
  return hasRole(user, "ADMINISTRACION") || hasRole(user, "GERENTE_GENERAL");
}

// REGLA: el color de fila y los seriales de las líneas los cambian en cualquier estado (salvo ANULADA, que valida la
// action) los mismos que el rango de activación: quienes editan algo del CV (decisión 2026-12-02).
export function canEditCvLineMarks(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return canEditCvActivation(user, cv);
}

// REGLA: un ingeniero nunca recibe costos ni márgenes; ese rol no otorga nada aquí (regla 12). Administración ve
// todas las versiones con sus costos, también borradores, para fijar el precio final (decisión 2026-11-19). Los
// involucrados en la venta (vendedores y los preventa de la versión) ven costo y venta (decisión 2026-11-27).
export function canSeeCvCosts(user: SessionUser, cv: CvAccessFacts): boolean {
  if (seesEverything(user) || hasRole(user, "ADMINISTRACION")) return true;
  if (hasRole(user, "COMERCIAL") && isOwnCv(user, cv)) return true;
  if (hasRole(user, "PREVENTA") && cv.presalesIds.includes(user.id))
    return true;
  const managedAreaIds = areaIdsWithRole(user, "GERENTE_AREA");
  return cv.lineAreaIds.some((areaId) => managedAreaIds.includes(areaId));
}

// REGLA: "CV: exportar Excel" sigue a "costos y margen" de la versión (§2.9).
export function canExportCvVersion(
  user: SessionUser,
  cv: CvAccessFacts,
): boolean {
  return canSeeCvCosts(user, cv);
}

function isOwnCv(user: SessionUser, cv: CvAccessFacts): boolean {
  return cv.createdById === user.id || cv.sellerIds.includes(user.id);
}

export type ApprovalRequestFacts = {
  kind: "AREA" | "GERENCIA_GENERAL";
  areaId: string | null;
};

// REGLA: la solicitud de un área la decide cualquier gerente de esa área; la del GG, el gerente general (§2.3).
// Sin delegación: nadie más puede decidirlas.
export function canDecideApproval(
  user: SessionUser,
  request: ApprovalRequestFacts,
): boolean {
  if (request.kind === "GERENCIA_GENERAL") {
    return hasRole(user, "GERENTE_GENERAL");
  }
  return (
    request.areaId !== null &&
    areaIdsWithRole(user, "GERENTE_AREA").includes(request.areaId)
  );
}
