// src/domain/pricing/split-sale-by-area.ts
// Reparto de la venta de un CV entre las áreas de sus líneas: cuánto suma cada una y su % del total, de mayor a
// menor (AGENTS.md §2.1: el área es obligatoria por línea; §15.4: se suman las líneas ya redondeadas).
import Decimal from "decimal.js";

export type AreaSaleLine = { areaId: string; totalSaleUsd: Decimal };
export type AreaSaleShare = {
  areaId: string;
  saleUsd: Decimal;
  /** null si el total del CV es 0. */
  sharePct: Decimal | null;
};

export function splitSaleByArea(
  lines: readonly AreaSaleLine[],
): AreaSaleShare[] {
  const byArea = new Map<string, Decimal>();
  for (const { areaId, totalSaleUsd } of lines)
    byArea.set(
      areaId,
      (byArea.get(areaId) ?? new Decimal(0)).plus(totalSaleUsd),
    );
  const total = [...byArea.values()].reduce(
    (acc, value) => acc.plus(value),
    new Decimal(0),
  );
  return [...byArea]
    .map(([areaId, saleUsd]) => ({
      areaId,
      saleUsd,
      sharePct: total.greaterThan(0)
        ? saleUsd
            .dividedBy(total)
            .times(100)
            .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
        : null,
    }))
    .sort((a, b) => b.saleUsd.comparedTo(a.saleUsd));
}
