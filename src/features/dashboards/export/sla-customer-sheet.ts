// src/features/dashboards/export/sla-customer-sheet.ts
// Hoja «SLA por cliente» del tablero operativo: tickets del periodo, % de resolución, promedios de respuesta y
// resolución en horas, y cumplidos, incumplidos y % del SLA de los resueltos en el periodo (AGENTS.md §2.7, §6).
import type { SlaCustomerRow } from "@/domain/dashboards/sla-by-customer";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";

const hours = (minutes: number | null | undefined) =>
  minutes == null ? null : Math.round((minutes / 60) * 100) / 100;

export function slaCustomerSheet(rows: SlaCustomerRow[]): SheetSpec {
  return {
    name: "Tickets y SLA por cliente",
    columns: [
      { header: "Cliente", key: "customer", width: 34 },
      { header: "Tickets que entraron", key: "created" },
      { header: "Resolución %", key: "resolvedPct", format: "pct" },
      { header: "Prom. respuesta (h)", key: "avgResponse" },
      { header: "Prom. resolución (h)", key: "avgResolution" },
      { header: "SLA 1.ª respuesta cumplidas", key: "frMet" },
      { header: "SLA 1.ª respuesta incumplidas", key: "frMissed" },
      { header: "SLA 1.ª respuesta %", key: "frPct", format: "pct" },
      { header: "SLA resolución cumplidas", key: "resMet" },
      { header: "SLA resolución incumplidas", key: "resMissed" },
      { header: "SLA resolución %", key: "resPct", format: "pct" },
    ],
    rows: rows.map((r) => ({
      customer: r.customerName,
      created: r.flow?.created ?? 0,
      resolvedPct: r.flow?.resolutionPct ?? null,
      avgResponse: hours(r.flow?.avgFirstResponseMinutes),
      avgResolution: hours(r.flow?.avgResolutionMinutes),
      frMet: r.firstResponse.met,
      frMissed: r.firstResponse.missed,
      frPct: r.firstResponse.pct,
      resMet: r.resolution.met,
      resMissed: r.resolution.missed,
      resPct: r.resolution.pct,
    })),
  };
}
