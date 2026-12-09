// src/domain/dashboards/sla-by-customer.test.ts
// SLA por cliente (AGENTS.md §2.7, §6): solo mediciones cerradas, por tipo, con los de más incumplimientos primero.
import { describe, expect, it } from "vitest";
import { type SlaMeasurementRow, slaByCustomer } from "./sla-by-customer";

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

  it("deja fuera a quien solo tiene mediciones en curso o en pausa", () => {
    expect(
      slaByCustomer([
        row("Banco Andino", "RESOLUCION", "EN_CURSO"),
        row("Banco Andino", "PRIMERA_RESPUESTA", "PAUSADO"),
      ]),
    ).toEqual([]);
  });
});
