// src/server/authz/sla-permissions.ts
// Quién edita las políticas de SLA (AGENTS.md §2.7, §2.9): las generales, el administrador del sistema; las propias
// de un cliente, además el GG y los gerentes de área (decisión 2026-12-12).
import { hasRole, type SessionUser } from "./roles";

export function canManageGeneralSla(user: SessionUser): boolean {
  return !user.customer && hasRole(user, "ADMIN_SISTEMA");
}

// POR QUÉ: el SLA de un cliente es parte de su contrato, que negocian la gerencia general y la de cada área; un
// cliente no es de un área, así que el gerente de área edita el de cualquiera.
export function canManageCustomerSla(user: SessionUser): boolean {
  if (user.customer) return false;
  return (
    canManageGeneralSla(user) ||
    hasRole(user, "GERENTE_GENERAL") ||
    hasRole(user, "GERENTE_AREA")
  );
}
