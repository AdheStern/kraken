// src/domain/pricing/split-sale-by-area.test.ts
// Reparto de la venta de un CV por área (AGENTS.md §2.1 y §15.4), con los montos de APROB-01 (§15.3).
import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { splitSaleByArea } from "./split-sale-by-area";

const line = (areaId: string, sale: string) => ({
  areaId,
  totalSaleUsd: new Decimal(sale),
});

describe("splitSaleByArea", () => {
  it("APROB-01 v1: suma por área y da su % del total, de mayor a menor", () => {
    const shares = splitSaleByArea([
      line("DIMATEL", "24500.00"),
      line("DIMANET", "30000.00"),
      line("DIMANET", "8000.00"),
    ]);
    expect(
      shares.map((s) => [
        s.areaId,
        s.saleUsd.toFixed(2),
        s.sharePct?.toFixed(1),
      ]),
    ).toEqual([
      ["DIMANET", "38000.00", "60.8"],
      ["DIMATEL", "24500.00", "39.2"],
    ]);
  });

  it("redondea el % a un decimal, half-up", () => {
    const shares = splitSaleByArea([
      line("A", "1.00"),
      line("B", "1.00"),
      line("C", "1.00"),
    ]);
    expect(shares.map((s) => s.sharePct?.toFixed(1))).toEqual([
      "33.3",
      "33.3",
      "33.3",
    ]);
  });

  it("con total 0 no hay %", () => {
    const shares = splitSaleByArea([line("A", "0"), line("B", "0")]);
    expect(shares.map((s) => s.sharePct)).toEqual([null, null]);
  });
});
