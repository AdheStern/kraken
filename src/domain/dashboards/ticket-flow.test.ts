// src/domain/dashboards/ticket-flow.test.ts
// Flujo de tickets del periodo (AGENTS.md §6): entrados, % resuelto sin cancelados y promedios de respuesta y
// resolución de lo ocurrido en el periodo, con resolver sin respuesta previa como primera respuesta (§2.7).
import { describe, expect, it } from "vitest";
import {
  type FlowTicket,
  summarizeTicketFlow,
  ticketFlowByCustomer,
} from "./ticket-flow";

const MARCH = {
  start: new Date("2031-03-01T04:00:00Z"),
  end: new Date("2031-04-01T04:00:00Z"),
};
const at = (iso: string) => new Date(`${iso}:00-04:00`);

const ticket = (patch: Partial<FlowTicket>): FlowTicket => ({
  customerId: "c1",
  customerName: "Banco Andino",
  status: "EN_PROGRESO",
  createdAt: at("2031-03-10T08:00"),
  firstResponseAt: null,
  isHistorical: false,
  scheduledFor: null,
  resolvedAt: null,
  ...patch,
});

describe("summarizeTicketFlow", () => {
  it("cuenta los entrados y su % resuelto sin los cancelados", () => {
    const flow = summarizeTicketFlow(
      [
        ticket({ status: "CERRADO", resolvedAt: at("2031-03-10T12:00") }),
        ticket({ status: "RESUELTO", resolvedAt: at("2031-03-11T08:00") }),
        ticket({ status: "EN_PROGRESO" }),
        ticket({ status: "CANCELADO" }),
        // Entró en febrero: no cuenta como entrado, sí su resolución de marzo.
        ticket({
          status: "CERRADO",
          createdAt: at("2031-02-28T08:00"),
          resolvedAt: at("2031-03-01T08:00"),
        }),
      ],
      MARCH,
    );
    expect(flow).toMatchObject({
      created: 4,
      resolved: 2,
      cancelled: 1,
      resolutionPct: 66.7,
      resolvedInPeriod: 3,
      // (240 + 1440 + 1440) / 3
      avgResolutionMinutes: 1040,
    });
  });

  it("promedia la primera respuesta y toma la resolución si no hubo respuesta antes", () => {
    const flow = summarizeTicketFlow(
      [
        ticket({ firstResponseAt: at("2031-03-10T08:30") }),
        ticket({ status: "RESUELTO", resolvedAt: at("2031-03-10T09:30") }),
        ticket({ firstResponseAt: at("2031-04-02T08:00") }),
      ],
      MARCH,
    );
    expect([flow.responded, flow.avgFirstResponseMinutes]).toEqual([2, 60]);
  });

  it("el trabajo previo cargado se mide desde su primer tramo y no tiene primera respuesta", () => {
    const flow = summarizeTicketFlow(
      [
        ticket({
          status: "CERRADO",
          isHistorical: true,
          firstResponseAt: at("2031-03-18T14:00"),
          resolvedAt: at("2031-03-18T17:00"),
        }),
      ],
      MARCH,
    );
    expect(flow).toMatchObject({
      responded: 0,
      avgFirstResponseMinutes: null,
      avgResolutionMinutes: 180,
    });
  });

  it("un ticket programado se mide desde su fecha, no desde que se coordinó", () => {
    const flow = summarizeTicketFlow(
      [
        ticket({
          status: "RESUELTO",
          scheduledFor: at("2031-03-18T14:00"),
          firstResponseAt: at("2031-03-18T14:20"),
          resolvedAt: at("2031-03-18T17:00"),
        }),
      ],
      MARCH,
    );
    expect(flow).toMatchObject({
      avgFirstResponseMinutes: 20,
      avgResolutionMinutes: 180,
    });
  });

  it("sin tickets no inventa porcentajes ni promedios", () => {
    expect(summarizeTicketFlow([], MARCH)).toEqual({
      created: 0,
      resolved: 0,
      cancelled: 0,
      resolutionPct: null,
      responded: 0,
      avgFirstResponseMinutes: null,
      resolvedInPeriod: 0,
      avgResolutionMinutes: null,
    });
  });
});

describe("ticketFlowByCustomer", () => {
  it("separa el flujo de cada cliente", () => {
    const rows = ticketFlowByCustomer(
      [
        ticket({}),
        ticket({ customerId: "c2", customerName: "Cervecería" }),
        ticket({ customerId: "c2", customerName: "Cervecería" }),
      ],
      MARCH,
    );
    expect(rows.map((r) => [r.customerName, r.flow.created])).toEqual([
      ["Banco Andino", 1],
      ["Cervecería", 2],
    ]);
  });
});
