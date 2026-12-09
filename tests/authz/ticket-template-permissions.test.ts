// tests/authz/ticket-template-permissions.test.ts
// Plantillas de ticket (AGENTS.md §2.9, decisión 2026-12-09): el coordinador y el gerente las de sus áreas; el GG y
// el administrador del sistema, todas; nadie más.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import {
  canManageAnyTicketTemplate,
  canManageTicketTemplates,
  scopeTicketTemplateQuery,
} from "@/server/authz/ticket-template-permissions";

const NET = "00000000-0000-4000-8000-0000000000a1";
const SOFT = "00000000-0000-4000-8000-0000000000a2";

function user(...roles: [RoleCode, string | null][]): SessionUser {
  return {
    id: "yo",
    name: "Yo",
    email: "yo@dima.test",
    image: null,
    roles: roles.map(([code, areaId]) => ({ code, areaId })),
  };
}

describe("§2.9 Plantillas de ticket", () => {
  it.each<[string, SessionUser, boolean, boolean]>([
    ["coordinador de DIMANET", user(["COORDINADOR_SOPORTE", NET]), true, false],
    ["gerente de DIMANET", user(["GERENTE_AREA", NET]), true, false],
    ["gerente general", user(["GERENTE_GENERAL", null]), true, true],
    ["administrador del sistema", user(["ADMIN_SISTEMA", null]), true, true],
  ])("%s gestiona las de sus áreas", (_who, someone, net, soft) => {
    expect(canManageAnyTicketTemplate(someone)).toBe(true);
    expect(canManageTicketTemplates(someone, { areaId: NET })).toBe(net);
    expect(canManageTicketTemplates(someone, { areaId: SOFT })).toBe(soft);
  });

  it.each<[string, SessionUser]>([
    ["ingeniero", user(["INGENIERO", NET])],
    ["comercial", user(["COMERCIAL", NET])],
    ["Administración", user(["ADMINISTRACION", null])],
    ["Desarrollo de Negocios", user(["DESARROLLO_NEGOCIOS", null])],
  ])("%s no gestiona plantillas", (_who, someone) => {
    expect(canManageAnyTicketTemplate(someone)).toBe(false);
    expect(canManageTicketTemplates(someone, { areaId: NET })).toBe(false);
  });

  it("el listado se limita a las áreas que gestiona", () => {
    expect(
      scopeTicketTemplateQuery(user(["COORDINADOR_SOPORTE", NET])),
    ).toEqual({ areaId: { in: [NET] } });
    expect(scopeTicketTemplateQuery(user(["GERENTE_GENERAL", null]))).toEqual(
      {},
    );
  });
});
