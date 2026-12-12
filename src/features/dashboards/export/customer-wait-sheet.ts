// src/features/dashboards/export/customer-wait-sheet.ts
// Hoja «Espera del cliente» del tablero operativo: por encargado y por cliente (AGENTS.md §2.7, §6, decisión
// 2026-12-12). Sin montos.
import type { WaitGroup } from "@/domain/dashboards/customer-wait-summary";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type { OperationsDashboard } from "../types";

export function customerWaitSheet(
  wait: OperationsDashboard["customerWait"],
): SheetSpec {
  const toRow = (group: string) => (g: WaitGroup) => ({
    group,
    name: g.name,
    tickets: g.tickets,
    withPause: g.withPause,
    pausedPct: g.pausedPct,
    latePauses: g.latePauses,
  });
  return {
    name: "Espera del cliente",
    columns: [
      { header: "Agrupado por", key: "group", width: 14 },
      { header: "Nombre", key: "name", width: 34 },
      { header: "Tickets resueltos", key: "tickets", format: "int" },
      { header: "Con pausa", key: "withPause", format: "int" },
      { header: "% del tiempo en pausa", key: "pausedPct", format: "pct" },
      { header: "Pausas en riesgo", key: "latePauses", format: "int" },
    ],
    rows: [
      ...wait.byOwner.map(toRow("Encargado")),
      ...wait.byCustomer.map(toRow("Cliente")),
    ],
  };
}
