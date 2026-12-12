// src/features/dashboards/export/term-usage-sheet.ts
// Hoja «Uso de contratos» del tablero operativo: por cliente, tecnología y área, contratos por vigencia, cuántos sin
// tope, tope, horas descontadas en el periodo y en la vigencia y % del tope (decisión 2026-12-12). Sin montos.
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type { TermUsageView } from "../types";

const hours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

const GROUPS = [
  ["byCustomer", "Cliente"],
  ["byTechnology", "Tecnología"],
  ["byArea", "Área"],
] as const;

export function termUsageSheet(
  terms: TermUsageView,
  periodLabel: string,
): SheetSpec {
  return {
    name: "Uso de contratos",
    columns: [
      { header: "Agrupado por", key: "group", width: 14 },
      { header: "Grupo", key: "label", width: 34 },
      { header: "Contratos", key: "contracts" },
      { header: "Sin tope", key: "uncapped" },
      { header: "Horas de tope", key: "cap" },
      { header: `Horas descontadas en ${periodLabel}`, key: "period" },
      { header: "Horas descontadas en la vigencia", key: "used" },
      { header: "Uso del tope %", key: "pct", format: "pct" },
    ],
    rows: GROUPS.flatMap(([key, group]) =>
      terms[key].map((row) => ({
        group,
        label: row.label,
        contracts: row.contracts,
        uncapped: row.uncapped,
        cap: hours(row.capMinutes),
        period: hours(row.periodMinutes),
        used: hours(row.usedMinutes),
        pct: row.capUsagePct,
      })),
    ),
  };
}
