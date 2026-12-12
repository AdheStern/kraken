// src/domain/dashboards/term-usage.test.ts
// Uso de los contratos por vigencia por grupo (decisión 2026-12-12): los sin tope suman a lo usado pero no al tope
// ni a su %, y primero lo que más se descontó en el periodo. Ver VIGENCIA-01 (§15.5).
import { describe, expect, it } from "vitest";
import { termUsageBreakdown } from "./term-usage";

describe("termUsageBreakdown", () => {
  it("separa los contratos con tope de los sin tope", () => {
    const [row] = termUsageBreakdown([
      {
        key: "a",
        label: "Banco",
        isUncapped: false,
        totals: { APERTURA: 600, CONSUMO: -300 },
        periodMinutes: 120,
      },
      {
        key: "a",
        label: "Banco",
        isUncapped: true,
        totals: { CONSUMO: -270 },
        periodMinutes: 270,
      },
    ]);
    expect(row).toEqual({
      key: "a",
      label: "Banco",
      contracts: 2,
      uncapped: 1,
      capMinutes: 600,
      usedMinutes: 570,
      periodMinutes: 390,
      capUsagePct: 50,
    });
  });

  it("sin contratos con tope no hay % del tope", () => {
    const [row] = termUsageBreakdown([
      {
        key: "a",
        label: "Banco",
        isUncapped: true,
        totals: { CONSUMO: -60, REVERSO: 30 },
        periodMinutes: 0,
      },
    ]);
    expect(row).toMatchObject({ usedMinutes: 30, capUsagePct: null });
  });

  it("ordena por lo descontado en el periodo, luego por lo usado", () => {
    const bag = (key: string, used: number, period: number) => ({
      key,
      label: key.toUpperCase(),
      isUncapped: true,
      totals: { CONSUMO: -used },
      periodMinutes: period,
    });
    const rows = termUsageBreakdown([
      bag("a", 900, 0),
      bag("b", 100, 60),
      bag("c", 500, 0),
    ]);
    expect(rows.map((r) => r.key)).toEqual(["b", "a", "c"]);
  });
});
