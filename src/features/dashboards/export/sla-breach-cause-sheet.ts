// src/features/dashboards/export/sla-breach-cause-sheet.ts
// Hoja «Causas de incumplimiento» del tablero operativo (AGENTS.md §2.7, §6, decisión 2026-12-12). Sin montos.
import { BREACH_CAUSE_LABELS } from "@/features/sla/sla-breach-labels";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type { OperationsDashboard } from "../types";

export function slaBreachCauseSheet(
  rows: OperationsDashboard["slaBreachCauses"],
): SheetSpec {
  return {
    name: "Causas de incumplimiento",
    columns: [
      { header: "Motivo", key: "cause", width: 34 },
      { header: "SLA incumplidos", key: "count" },
      { header: "% de los incumplidos", key: "pct", format: "pct" },
    ],
    rows: rows.map((r) => ({
      cause: r.cause ? BREACH_CAUSE_LABELS[r.cause] : "Sin motivo indicado",
      count: r.count,
      pct: r.pct,
    })),
  };
}
