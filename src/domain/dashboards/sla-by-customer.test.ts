// src/domain/dashboards/sla-by-customer.test.ts
// Tickets y SLA por cliente (AGENTS.md §2.7, §6): solo mediciones cerradas, por tipo, con los de más incumplimientos
// primero, y el flujo de tickets del periodo.
import { describe, expect, it } from "vitest";
import { type SlaMeasurementRow, slaByCustomer } from "./sla-by-customer";
import { summarizeTicketFlow } from "./ticket-flow";

const MARCH = {
  start: new Date("2031-03-01T04:00:00Z"),
  end: new Date("2031-04-01T04:00:00Z"),
};

const row = (
  customerName: string,
  kind: SlaMeasurementRow["kind"],
  status: SlaMeasurementRow["status"],
): SlaMeasurementRow => ({
  customerId: customerName,
  customerName,
  kind,
  status,
});

describe("slaByCustomer", () => {
  it("agrupa por cliente y ordena por incumplimientos", () => {
    const result = slaByCustomer([
      row("Banco Andino", "RESOLUCION", "CUMPLIDO"),
      row("Banco Andino", "PRIMERA_RESPUESTA", "CUMPLIDO"),
      row("Cervecería", "RESOLUCION", "INCUMPLIDO"),
      row("Cervecería", "RESOLUCION", "CUMPLIDO"),
      row("Cervecería", "PRIMERA_RESPUESTA", "INCUMPLIDO"),
    ]);
    expect(result.map((r) => [r.customerName, r.missed])).toEqual([
      ["Cervecería", 2],
      ["Banco Andino", 0],
    ]);
    expect(result[0].resolution).toEqual({ met: 1, missed: 1, pct: 50 });
    expect(result[0].firstResponse).toEqual({ met: 0, missed: 1, pct: 0 });
  });

  it("suma el flujo del periodo y muestra a quien tiene tickets sin SLA medido", () => {
    const flow = summarizeTicketFlow(
      [
        {
          customerId: "Minera",
          customerName: "Minera",
          status: "NUEVO",
          createdAt: new Date("2031-03-10T12:00:00Z"),
          firstResponseAt: null,
          isHistorical: false,
          scheduledFor: null,
          resolvedAt: null,
        },
      ],
      MARCH,
    );
    const result = slaByCustomer(
      [row("Banco Andino", "RESOLUCION", "CUMPLIDO")],
      [{ customerId: "Minera", customerName: "Minera", flow }],
    );
    expect(
      result.map((r) => [r.customerName, r.flow?.created ?? null]),
    ).toEqual([
      ["Minera", 1],
      ["Banco Andino", null],
    ]);
    expect(result[0].resolution.pct).toBeNull();
  });

  it("deja fuera a quien solo tiene mediciones en curso o en pausa", () => {
    expect(
      slaByCustomer([
        row("Banco Andino", "RESOLUCION", "EN_CURSO"),
        row("Banco Andino", "PRIMERA_RESPUESTA", "PAUSADO"),
      ]),
    ).toEqual([]);
  });
});
