// tests/authz/admin-permissions.test.ts
// Administración (AGENTS.md §1 roles, §2.9): quién gestiona el catálogo comercial y quién la estructura,
// los usuarios y los parámetros.
import { describe, expect, it } from "vitest";
import { canManageAdminAccess } from "@/features/admin/admin-access";
import type { RoleCode } from "@/generated/prisma/enums";
import {
  canChangeCvCustomer,
  canMarkInternalCustomer,
  canOpenAdmin,
} from "@/server/authz/admin-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCvCustomerChangeQuery } from "@/server/authz/scope-cv-customer-change-query";

function user(...roles: RoleCode[]): SessionUser {
  return {
    id: "yo",
    name: "Yo",
    email: "yo@dima.test",
    image: null,
    roles: roles.map((code) => ({ code, areaId: null })),
  };
}

function withArea(code: RoleCode): SessionUser {
  return { ...user(), roles: [{ code, areaId: "area-1" }] };
}

describe("§2.9 Administración", () => {
  it("solo el administrador del sistema marca al cliente interno", () => {
    expect(canMarkInternalCustomer(user("ADMIN_SISTEMA"))).toBe(true);
    for (const code of [
      "ADMINISTRACION",
      "GERENTE_GENERAL",
      "DESARROLLO_NEGOCIOS",
    ] as RoleCode[])
      expect(canMarkInternalCustomer(user(code))).toBe(false);
  });

  it("el administrador del sistema gestiona todo", () => {
    const admin = user("ADMIN_SISTEMA");
    expect(canManageAdminAccess(admin, "system")).toBe(true);
    expect(canManageAdminAccess(admin, "commercial")).toBe(true);
  });

  it("Administración gestiona clientes, proveedores y productos, no la estructura", () => {
    const office = user("ADMINISTRACION");
    expect(canManageAdminAccess(office, "commercial")).toBe(true);
    expect(canManageAdminAccess(office, "system")).toBe(false);
    expect(canOpenAdmin(office)).toBe(true);
  });

  it.each<RoleCode>([
    "GERENTE_AREA",
    "COMERCIAL",
    "PREVENTA",
    "INGENIERO",
    "COORDINADOR_SOPORTE",
    "ALMACEN",
  ])("%s sin área no entra a la administración", (role) => {
    expect(canOpenAdmin(user(role))).toBe(false);
  });

  it.each<[string, SessionUser]>([
    ["gerente general", user("GERENTE_GENERAL")],
    ["coordinador de un área", withArea("COORDINADOR_SOPORTE")],
    ["gerente de un área", withArea("GERENTE_AREA")],
  ])("el %s entra solo por las plantillas de ticket (decisión 2026-12-09)", (_who, someone) => {
    expect(canOpenAdmin(someone)).toBe(true);
    expect(canManageAdminAccess(someone, "support")).toBe(true);
    expect(canManageAdminAccess(someone, "system")).toBe(false);
    expect(canManageAdminAccess(someone, "commercial")).toBe(false);
  });

  it("solo el administrador del sistema cambia el cliente de un CV (decisión 2026-11-12)", () => {
    const admin = user("ADMIN_SISTEMA");
    expect(canChangeCvCustomer(admin)).toBe(true);
    expect(scopeCvCustomerChangeQuery(admin)).toEqual({});
  });

  it.each<RoleCode>([
    "GERENTE_GENERAL",
    "GERENTE_AREA",
    "COMERCIAL",
    "ADMINISTRACION",
    "DESARROLLO_NEGOCIOS",
    "COORDINADOR_SOPORTE",
  ])("%s no cambia el cliente de un CV ni ve la lista", (role) => {
    expect(canChangeCvCustomer(user(role))).toBe(false);
    expect(scopeCvCustomerChangeQuery(user(role))).toEqual({ id: { in: [] } });
  });
});
