// src/domain/dashboards/sla-breach-causes.test.ts
// Causas de incumplimiento del SLA (AGENTS.md §2.7, §6, decisión 2026-12-12).
import { describe, expect, it } from "vitest";
import { slaBreachCauses } from "./sla-breach-causes";

describe("slaBreachCauses", () => {
  it("cuenta solo los incumplidos, de la causa más frecuente a la menos, sin motivo al final", () => {
    expect(
      slaBreachCauses([
        { status: "INCUMPLIDO", cause: null },
        { status: "INCUMPLIDO", cause: null },
        { status: "INCUMPLIDO", cause: null },
        { status: "INCUMPLIDO", cause: "ESPERA_REPUESTO" },
        { status: "INCUMPLIDO", cause: "FALTA_PERSONAL" },
        { status: "INCUMPLIDO", cause: "FALTA_PERSONAL" },
        { status: "CUMPLIDO", cause: "FALTA_PERSONAL" },
        { status: "EN_CURSO", cause: null },
      ]),
    ).toEqual([
      { cause: "FALTA_PERSONAL", count: 2, pct: 33.3 },
      { cause: "ESPERA_REPUESTO", count: 1, pct: 16.7 },
      { cause: null, count: 3, pct: 50 },
    ]);
  });

  it("sin incumplimientos no hay causas", () => {
    expect(slaBreachCauses([{ status: "CUMPLIDO", cause: null }])).toEqual([]);
  });
});
