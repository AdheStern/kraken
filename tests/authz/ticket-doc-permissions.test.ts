// tests/authz/ticket-doc-permissions.test.ts
// Enlazar un ticket con la documentación y escribir su lección (AGENTS.md §2.9, §2.10; decisión 2026-12-09): quien
// lo trabaja o lo gestiona; la lección, con el ticket resuelto o cerrado. El proyecto de tickets lo enlaza quien
// crea sus tickets (decisión 2026-12-10).
import { describe, expect, it } from "vitest";
import type { RoleCode } from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import {
  canLinkProjectDocs,
  canLinkTicketDocs,
  canWriteTicketLesson,
} from "@/server/authz/ticket-doc-permissions";

const NET = "00000000-0000-4000-8000-0000000000a1";
const SOFT = "00000000-0000-4000-8000-0000000000a2";
const ticket = {
  areaIds: [NET],
  ownerId: "encargado",
  subtaskAssigneeIds: ["ejecutor"],
};

function user(id: string, ...roles: [RoleCode, string | null][]): SessionUser {
  return {
    id,
    name: id,
    email: `${id}@dima.test`,
    image: null,
    roles: roles.map(([code, areaId]) => ({ code, areaId })),
  };
}

describe("§2.9 Documentación desde el ticket", () => {
  it.each<[string, SessionUser, boolean]>([
    ["el encargado", user("encargado", ["INGENIERO", NET]), true],
    ["el ejecutor de una subtarea", user("ejecutor", ["INGENIERO", NET]), true],
    ["el coordinador del área", user("c", ["COORDINADOR_SOPORTE", NET]), true],
    ["el gerente del área", user("g", ["GERENTE_AREA", NET]), true],
    ["el gerente general", user("gg", ["GERENTE_GENERAL", null]), true],
    ["un ingeniero ajeno", user("otro", ["INGENIERO", NET]), false],
    [
      "el coordinador de otra área",
      user("c2", ["COORDINADOR_SOPORTE", SOFT]),
      false,
    ],
    ["el comercial", user("com", ["COMERCIAL", NET]), false],
  ])("%s enlaza: %s", (_who, someone, allowed) => {
    expect(canLinkTicketDocs(someone, ticket)).toBe(allowed);
  });

  it("la lección exige el ticket resuelto o cerrado", () => {
    const owner = user("encargado", ["INGENIERO", NET]);
    for (const status of ["RESUELTO", "CERRADO"] as const)
      expect(canWriteTicketLesson(owner, { ...ticket, status })).toBe(true);
    for (const status of ["NUEVO", "EN_PROGRESO", "CANCELADO"] as const)
      expect(canWriteTicketLesson(owner, { ...ticket, status })).toBe(false);
  });

  it.each<[string, SessionUser, boolean]>([
    ["el coordinador del área", user("c", ["COORDINADOR_SOPORTE", NET]), true],
    ["el gerente del área", user("g", ["GERENTE_AREA", NET]), true],
    ["el gerente general", user("gg", ["GERENTE_GENERAL", null]), true],
    ["un ingeniero del área", user("i", ["INGENIERO", NET]), false],
    [
      "el coordinador de otra área",
      user("c2", ["COORDINADOR_SOPORTE", SOFT]),
      false,
    ],
  ])("%s enlaza el proyecto de tickets: %s", (_who, someone, allowed) => {
    expect(canLinkProjectDocs(someone, { areaIds: [NET] })).toBe(allowed);
  });
});
