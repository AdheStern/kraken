// src/domain/tickets/plan-incident-resolution.test.ts
// Resolver un incidente mayor (decisión 2026-12-10, AGENTS.md §2.6, §8): cada ticket elegible llega a RESUELTO por
// transiciones válidas; los demás se omiten con su motivo y ninguno se cierra.
import { describe, expect, it } from "vitest";
import {
  type IncidentTicket,
  planIncidentResolution,
} from "./plan-incident-resolution";
import { canTransitionTicket, type TicketStatus } from "./ticket-state-machine";

const ticket = (
  id: string,
  status: TicketStatus,
  over: Partial<IncidentTicket> = {},
): IncidentTicket => ({ id, status, hasOwner: true, canManage: true, ...over });

describe("planIncidentResolution", () => {
  it.each<[TicketStatus, TicketStatus[]]>([
    ["EN_PROGRESO", ["RESUELTO"]],
    ["ASIGNADO", ["EN_PROGRESO", "RESUELTO"]],
    ["EN_ESPERA_CLIENTE", ["EN_PROGRESO", "RESUELTO"]],
    ["NUEVO", ["ASIGNADO", "EN_PROGRESO", "RESUELTO"]],
  ])("desde %s resuelve por %j", (status, path) => {
    expect(planIncidentResolution([ticket("t", status)])).toEqual({
      resolve: [{ ticketId: "t", path }],
      skipped: [],
    });
  });

  it("cada paso del camino es una transición permitida y nunca pasa por CERRADO", () => {
    for (const status of [
      "NUEVO",
      "ASIGNADO",
      "EN_PROGRESO",
      "EN_ESPERA_CLIENTE",
    ] as const) {
      const [step] = planIncidentResolution([ticket("t", status)]).resolve;
      let from: TicketStatus = status;
      for (const to of step.path) {
        expect(canTransitionTicket(from, to)).toBe(true);
        expect(to).not.toBe("CERRADO");
        from = to;
      }
      expect(from).toBe("RESUELTO");
    }
  });

  it("omite con su motivo lo resuelto, cerrado, cancelado, sin encargado o sin permiso", () => {
    const plan = planIncidentResolution([
      ticket("a", "RESUELTO"),
      ticket("b", "CERRADO"),
      ticket("c", "CANCELADO"),
      ticket("d", "NUEVO", { hasOwner: false }),
      ticket("e", "EN_PROGRESO", { canManage: false }),
      ticket("f", "EN_PROGRESO"),
    ]);
    expect(plan.skipped).toEqual([
      { ticketId: "a", reason: "YA_RESUELTO" },
      { ticketId: "b", reason: "CERRADO" },
      { ticketId: "c", reason: "CANCELADO" },
      { ticketId: "d", reason: "SIN_ENCARGADO" },
      { ticketId: "e", reason: "SIN_PERMISO" },
    ]);
    expect(plan.resolve.map((r) => r.ticketId)).toEqual(["f"]);
  });

  it("sin tickets no hay nada que hacer", () => {
    expect(planIncidentResolution([])).toEqual({ resolve: [], skipped: [] });
  });
});
