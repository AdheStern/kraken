// src/domain/dashboards/term-usage.ts
// Uso de los contratos por vigencia agrupado por cliente, tecnología o área: contratos, cuántos sin tope, tope, lo
// descontado en el periodo y en toda la vigencia y el % del tope usado (AGENTS.md §2.4, §6, decisión 2026-12-12).
import { type MovementTotals, summarizeBag } from "../hours/summarize-bag";
import { sharePct } from "./stats";

export type TermUsageBag = {
  key: string;
  label: string;
  isUncapped: boolean;
  totals: MovementTotals;
  periodMinutes: number;
};

export type TermUsageRow = {
  key: string;
  label: string;
  contracts: number;
  uncapped: number;
  capMinutes: number;
  usedMinutes: number;
  periodMinutes: number;
  capUsagePct: number | null;
};

// REGLA: las cifras de cada contrato salen de summarizeBag (§6). Un contrato sin tope no tiene APERTURA: suma a lo
// usado pero no al tope ni a su %, que mide solo lo usado de los contratos con tope (§2.4).
export function termUsageBreakdown(
  bags: readonly TermUsageBag[],
): TermUsageRow[] {
  const rows = new Map<string, TermUsageRow & { cappedUsed: number }>();
  for (const bag of bags) {
    const figures = summarizeBag(bag.totals, 0);
    const row = rows.get(bag.key) ?? empty(bag.key, bag.label);
    row.contracts += 1;
    row.usedMinutes += figures.consumedMinutes;
    row.periodMinutes += bag.periodMinutes;
    if (bag.isUncapped) row.uncapped += 1;
    else {
      row.capMinutes += figures.soldMinutes;
      row.cappedUsed += figures.consumedMinutes;
    }
    rows.set(bag.key, row);
  }
  return [...rows.values()]
    .map(({ cappedUsed, ...row }) => ({
      ...row,
      capUsagePct: sharePct(cappedUsed, row.capMinutes),
    }))
    .sort(byUse);
}

function empty(key: string, label: string) {
  return {
    key,
    label,
    contracts: 0,
    uncapped: 0,
    capMinutes: 0,
    usedMinutes: 0,
    periodMinutes: 0,
    capUsagePct: null,
    cappedUsed: 0,
  };
}

// POR QUÉ: primero lo que más se descontó en el periodo: es donde se va el soporte que no se cobra por hora.
function byUse(a: TermUsageRow, b: TermUsageRow): number {
  return (
    b.periodMinutes - a.periodMinutes ||
    b.usedMinutes - a.usedMinutes ||
    a.label.localeCompare(b.label, "es")
  );
}
