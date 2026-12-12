// tests/authz/sla-permissions.test.ts
// Políticas de SLA (AGENTS.md §2.9, decisión 2026-12-12): las generales, el administrador del sistema; las de un
// cliente, además el GG y los gerentes de área; nadie más.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import {
  canManageCustomerSla,
  canManageGeneralSla,
} from "@/server/authz/sla-permissions";

const NET = "00000000-0000-4000-8000-0000000000a1";

function user(code: RoleCode, areaId: string | null = null): SessionUser {
  return {
    id: "yo",
    name: "Yo",
    email: "yo@dima.test",
    image: null,
    roles: [{ code, areaId }],
  };
}

describe("§2.9 Políticas de SLA", () => {
  it.each<[string, SessionUser, boolean, boolean]>([
    ["administrador del sistema", user("ADMIN_SISTEMA"), true, true],
    ["gerente general", user("GERENTE_GENERAL"), false, true],
    ["gerente de área", user("GERENTE_AREA", NET), false, true],
    ["coordinador", user("COORDINADOR_SOPORTE", NET), false, false],
    ["ingeniero", user("INGENIERO", NET), false, false],
    ["comercial", user("COMERCIAL", NET), false, false],
    ["Administración", user("ADMINISTRACION"), false, false],
    ["Desarrollo de Negocios", user("DESARROLLO_NEGOCIOS"), false, false],
  ])("%s", (_who, someone, general, customer) => {
    expect(canManageGeneralSla(someone)).toBe(general);
    expect(canManageCustomerSla(someone)).toBe(customer);
  });
});
