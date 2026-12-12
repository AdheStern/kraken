// src/domain/sla/customer-sla-report.test.ts
// Resumen del informe mensual de SLA de un cliente (AGENTS.md §2.7).
import { describe, expect, it } from "vitest";
import { summarizeSlaReport } from "./customer-sla-report";

describe("summarizeSlaReport", () => {
  it("cuenta solo los SLA decididos de cada tipo", () => {
    expect(
      summarizeSlaReport([
        { firstResponse: "CUMPLIDO", resolution: "CUMPLIDO" },
        { firstResponse: "INCUMPLIDO", resolution: "CUMPLIDO" },
        { firstResponse: "CUMPLIDO", resolution: "INCUMPLIDO" },
        { firstResponse: null, resolution: null },
      ]),
    ).toEqual({
      tickets: 4,
      firstResponse: { measured: 3, met: 2, breached: 1, pct: 66.7 },
      resolution: { measured: 3, met: 2, breached: 1, pct: 66.7 },
    });
  });

  it("sin tickets no hay porcentaje", () => {
    expect(summarizeSlaReport([]).resolution).toEqual({
      measured: 0,
      met: 0,
      breached: 0,
      pct: null,
    });
  });
});
