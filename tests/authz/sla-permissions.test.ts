// tests/authz/sla-permissions.test.ts
// Políticas de SLA (AGENTS.md §2.9, decisión 2026-12-12): las generales, el administrador del sistema; las de un
// cliente, además el GG y los gerentes de área; nadie más. El motivo de un incumplimiento, quien gestiona el ticket.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import {
  canManageCustomerSla,
  canManageGeneralSla,
  canRecordSlaBreachCause,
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

const OTHER = "00000000-0000-4000-8000-0000000000a2";
const ticket = { areaIds: [NET], ownerId: "encargado", subtaskAssigneeIds: [] };

describe("§2.9 Motivo del incumplimiento del SLA", () => {
  it.each<[string, SessionUser, boolean]>([
    ["gerente general", user("GERENTE_GENERAL"), true],
    ["gerente del área", user("GERENTE_AREA", NET), true],
    ["coordinador del área", user("COORDINADOR_SOPORTE", NET), true],
    ["coordinador de otra área", user("COORDINADOR_SOPORTE", OTHER), false],
    ["encargado", { ...user("INGENIERO", NET), id: "encargado" }, true],
    ["otro ingeniero del área", user("INGENIERO", NET), false],
    ["comercial", user("COMERCIAL", NET), false],
    ["administrador del sistema", user("ADMIN_SISTEMA"), false],
  ])("%s", (_who, someone, expected) => {
    expect(canRecordSlaBreachCause(someone, ticket)).toBe(expected);
  });
});
