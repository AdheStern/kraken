// src/features/dashboards/export/sla-customer-sheet.ts
// Hoja «SLA por cliente» del tablero operativo: cumplidos, incumplidos y % de primera respuesta y resolución de los
// tickets resueltos en el periodo (AGENTS.md §2.7, §6). Sin montos.
import type { SlaCustomerRow } from "@/domain/dashboards/sla-by-customer";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";

export function slaCustomerSheet(rows: SlaCustomerRow[]): SheetSpec {
  return {
    name: "SLA por cliente",
    columns: [
      { header: "Cliente", key: "customer", width: 34 },
      { header: "1.ª respuesta cumplidas", key: "frMet" },
      { header: "1.ª respuesta incumplidas", key: "frMissed" },
      { header: "1.ª respuesta %", key: "frPct", format: "pct" },
      { header: "Resolución cumplidas", key: "resMet" },
      { header: "Resolución incumplidas", key: "resMissed" },
      { header: "Resolución %", key: "resPct", format: "pct" },
    ],
    rows: rows.map((r) => ({
      customer: r.customerName,
      frMet: r.firstResponse.met,
      frMissed: r.firstResponse.missed,
      frPct: r.firstResponse.pct,
      resMet: r.resolution.met,
      resMissed: r.resolution.missed,
      resPct: r.resolution.pct,
    })),
  };
}
