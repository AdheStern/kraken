// src/domain/dashboards/customer-wait-summary.test.ts
// Uso de la espera del cliente por encargado y por cliente (AGENTS.md §2.7, §6, decisión 2026-12-12).
import { describe, expect, it } from "vitest";
import { summarizeCustomerWait } from "./customer-wait-summary";

const ana = { id: "ana", name: "Ana" };
const beto = { id: "beto", name: "Beto" };
const bisa = { id: "bisa", name: "Banco Bisa" };
const wait = (lifeMinutes: number, pausedMinutes: number, latePauses = 0) => ({
  lifeMinutes,
  pausedMinutes,
  pauses: pausedMinutes > 0 ? 1 : 0,
  latePauses,
});

describe("summarizeCustomerWait", () => {
  it("pondera la pausa por la vida de los tickets y pone primero a quien pausa con el reloj en riesgo", () => {
    const summary = summarizeCustomerWait([
      { owner: ana, customer: bisa, wait: wait(100, 50) },
      { owner: beto, customer: bisa, wait: wait(300, 30, 1) },
      { owner: null, customer: bisa, wait: wait(100, 0) },
    ]);
    expect(summary.total).toEqual({
      tickets: 3,
      withPause: 2,
      pausedPct: 16,
      latePauses: 1,
    });
    expect(
      summary.byOwner.map((g) => [g.name, g.pausedPct, g.latePauses]),
    ).toEqual([
      ["Beto", 10, 1],
      ["Ana", 50, 0],
      ["Sin encargado", 0, 0],
    ]);
    expect(summary.byCustomer).toHaveLength(1);
  });

  it("sin tickets no hay porcentaje", () => {
    expect(summarizeCustomerWait([]).total.pausedPct).toBeNull();
  });
});
