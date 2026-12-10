// tests/authz/major-incident-permissions.test.ts
// Incidente mayor (AGENTS.md §2.9, decisión 2026-12-10): lo gestionan el coordinador y el gerente de sus áreas y el
// GG; lo ven quienes ven tickets en sus áreas; enlaza un ticket quien lo gestiona, si no está cerrado ni cancelado.
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import {
  canCreateMajorIncident,
  canLinkTicketToIncident,
  canManageMajorIncident,
  canSeeMajorIncidents,
  scopeMajorIncidentQuery,
} from "@/server/authz/major-incident-permissions";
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

const customer: SessionUser = {
  ...user(["CLIENTE", null]),
  customer: {
    customerId: "c1",
    seesBags: true,
    requestsWork: true,
    comments: true,
  },
};

const incident = { areaIds: [NET] };
const ticket = (status = "EN_PROGRESO", ownerId: string | null = null) => ({
  areaIds: [NET],
  ownerId,
  subtaskAssigneeIds: [] as string[],
  status,
});

describe("§2.9 Incidente mayor: gestionar", () => {
  it.each<[string, SessionUser, boolean, boolean]>([
    ["coordinador de DIMANET", user(["COORDINADOR_SOPORTE", NET]), true, true],
    ["gerente de DIMANET", user(["GERENTE_AREA", NET]), true, true],
    ["gerente de DIMASOFT", user(["GERENTE_AREA", SOFT]), false, true],
    ["gerente general", user(["GERENTE_GENERAL", null]), true, true],
    [
      "Desarrollo de Negocios",
      user(["DESARROLLO_NEGOCIOS", null]),
      false,
      false,
    ],
    ["ingeniero de DIMANET", user(["INGENIERO", NET]), false, false],
    ["comercial", user(["COMERCIAL", NET]), false, false],
    ["Administración", user(["ADMINISTRACION", null]), false, false],
    ["cuenta del portal", customer, false, false],
  ])("%s", (_who, someone, manage, create) => {
    expect(canManageMajorIncident(someone, incident)).toBe(manage);
    expect(canCreateMajorIncident(someone)).toBe(create);
  });
});

describe("§2.9 Incidente mayor: enlazar un ticket", () => {
  it.each<[string, SessionUser, ReturnType<typeof ticket>, boolean]>([
    ["el encargado", user(["INGENIERO", SOFT]), ticket("ASIGNADO", "yo"), true],
    ["el coordinador", user(["COORDINADOR_SOPORTE", NET]), ticket(), true],
    ["un ingeniero ajeno", user(["INGENIERO", NET]), ticket(), false],
    [
      "con el ticket cerrado",
      user(["COORDINADOR_SOPORTE", NET]),
      ticket("CERRADO"),
      false,
    ],
    [
      "con el ticket cancelado",
      user(["GERENTE_GENERAL", null]),
      ticket("CANCELADO"),
      false,
    ],
    ["la cuenta del portal", customer, ticket("EN_PROGRESO", "yo"), false],
  ])("%s", (_who, someone, access, expected) => {
    expect(canLinkTicketToIncident(someone, access)).toBe(expected);
  });
});

describe("§2.9 Incidente mayor: ver", () => {
  it("GG y Desarrollo de Negocios ven todos", () => {
    expect(scopeMajorIncidentQuery(user(["GERENTE_GENERAL", null]))).toEqual(
      {},
    );
    expect(
      scopeMajorIncidentQuery(user(["DESARROLLO_NEGOCIOS", null])),
    ).toEqual({});
  });

  it("el coordinador ve los de sus áreas o con un ticket que ve", () => {
    expect(
      scopeMajorIncidentQuery(user(["COORDINADOR_SOPORTE", NET])),
    ).toMatchObject({
      OR: [{ areas: { some: { areaId: { in: [NET] } } } }, expect.anything()],
    });
  });

  it.each<[string, SessionUser]>([
    ["Administración", user(["ADMINISTRACION", null])],
    ["la cuenta del portal", customer],
  ])("%s no ve ninguno", (_who, someone) => {
    expect(canSeeMajorIncidents(someone)).toBe(false);
    expect(scopeMajorIncidentQuery(someone)).toEqual({ id: { in: [] } });
  });
});
