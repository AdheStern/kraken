// tests/authz/canned-response-permissions.test.ts
// Respuestas predefinidas (AGENTS.md §2.9, decisión 2026-12-10): las gestionan el coordinador y el gerente de sus
// áreas, el GG y el administrador del sistema, todas; las usa quien trabaja o gestiona el ticket.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import {
  canManageCannedResponses,
  canUseCannedResponses,
  scopeCannedResponseQuery,
  scopeTicketCannedResponseQuery,
} from "@/server/authz/canned-response-permissions";
import type { SessionUser } from "@/server/authz/roles";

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

const ticket = (over: Partial<{ ownerId: string | null }> = {}) => ({
  areaIds: [NET],
  ownerId: null,
  subtaskAssigneeIds: [] as string[],
  ...over,
});

describe("§2.9 Respuestas predefinidas: gestionar", () => {
  it.each<[string, SessionUser, boolean, boolean]>([
    ["coordinador de DIMANET", user(["COORDINADOR_SOPORTE", NET]), true, false],
    ["gerente de DIMANET", user(["GERENTE_AREA", NET]), true, false],
    ["gerente general", user(["GERENTE_GENERAL", null]), true, true],
    ["administrador del sistema", user(["ADMIN_SISTEMA", null]), true, true],
    ["ingeniero", user(["INGENIERO", NET]), false, false],
    ["Administración", user(["ADMINISTRACION", null]), false, false],
  ])("%s", (_who, someone, net, soft) => {
    expect(canManageCannedResponses(someone, { areaId: NET })).toBe(net);
    expect(canManageCannedResponses(someone, { areaId: SOFT })).toBe(soft);
  });

  it("el listado se limita a las áreas que gestiona", () => {
    expect(
      scopeCannedResponseQuery(user(["COORDINADOR_SOPORTE", NET])),
    ).toEqual({ areaId: { in: [NET] } });
    expect(scopeCannedResponseQuery(user(["ADMIN_SISTEMA", null]))).toEqual({});
  });
});

describe("§2.9 Respuestas predefinidas: usar en un ticket", () => {
  it.each<[string, SessionUser, ReturnType<typeof ticket>, boolean]>([
    [
      "el encargado",
      user(["INGENIERO", SOFT]),
      ticket({ ownerId: "yo" }),
      true,
    ],
    [
      "el coordinador del área",
      user(["COORDINADOR_SOPORTE", NET]),
      ticket(),
      true,
    ],
    ["un ingeniero ajeno", user(["INGENIERO", NET]), ticket(), false],
    ["el comercial", user(["COMERCIAL", NET]), ticket(), false],
  ])("%s", (_who, someone, access, expected) => {
    expect(canUseCannedResponses(someone, access)).toBe(expected);
  });

  it("en el ticket se ofrecen solo las activas de sus áreas", () => {
    expect(scopeTicketCannedResponseQuery({ areaIds: [NET, SOFT] })).toEqual({
      isActive: true,
      areaId: { in: [NET, SOFT] },
    });
  });
});
