// src/server/authz/admin-permissions.ts
// Permisos de administración (AGENTS.md §1 roles, §2.9, §5 Administración): quién gestiona cada catálogo.
import { hasRole, type SessionUser } from "./roles";
import { canManageAnyTicketTemplate } from "./ticket-template-permissions";

// REGLA: el administrador del sistema gestiona usuarios, parámetros y los catálogos de estructura (áreas,
// ciudades, calendario, tecnologías, unidades, tipos de servicio); no ve montos por ese rol (§2.9).
export function canManageSystem(user: SessionUser): boolean {
  return hasRole(user, "ADMIN_SISTEMA");
}

// REGLA: Administración gestiona clientes y proveedores (§1); los productos van con ellos.
export function canManageCommercialCatalogs(user: SessionUser): boolean {
  return hasRole(user, "ADMINISTRACION") || hasRole(user, "ADMIN_SISTEMA");
}

// REGLA: corregir el cliente de un CV es solo del administrador del sistema, nadie más (§2.3, decisión 2026-11-12).
export function canChangeCvCustomer(user: SessionUser): boolean {
  return hasRole(user, "ADMIN_SISTEMA");
}

// REGLA: marcar a DIMA como cliente interno cambia cómo se cierran sus tickets y qué cuentan los tableros; es del
// administrador del sistema, como corregir el cliente de un CV (decisión 2026-12-12).
export function canMarkInternalCustomer(user: SessionUser): boolean {
  return hasRole(user, "ADMIN_SISTEMA");
}

// POR QUÉ: el coordinador, el gerente de área y el GG entran a Administración solo por las plantillas de ticket.
export function canOpenAdmin(user: SessionUser): boolean {
  return (
    canManageSystem(user) ||
    canManageCommercialCatalogs(user) ||
    canManageAnyTicketTemplate(user)
  );
}
