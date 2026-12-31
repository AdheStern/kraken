// src/features/sales-control/export/cv-list-sheet.ts
// Hoja del Excel consolidado de CV (AGENTS.md §5): las mismas columnas de la tabla del listado, una fila por CV.
import type {
  SheetColumn,
  SheetSpec,
} from "@/server/dashboards/sheets-to-xlsx";
import { CV_STATUS_LABELS } from "../components/cv-status-badge";
import type { CvListRow } from "../types";

const COST_COLUMN: SheetColumn = {
  header: "Costo USD",
  key: "cost",
  width: 16,
  format: "usd",
};

const date = new Intl.DateTimeFormat("es-BO", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/La_Paz",
});

export function cvListSheet(cvs: readonly CvListRow[]): SheetSpec {
  // REGLA: quien no ve costos de ningún CV no recibe la columna, como en la tabla (regla 12).
  const showsCost = cvs.some((cv) => cv.totalCostUsd !== null);
  return {
    name: "Controles de Venta",
    columns: [
      { header: "Código", key: "code", width: 16 },
      { header: "Título", key: "title", width: 48 },
      { header: "Cliente", key: "customer", width: 36 },
      { header: "Área", key: "areas", width: 22 },
      { header: "Vendedor", key: "sellers", width: 30 },
      { header: "Estado", key: "status", width: 15 },
      ...(showsCost ? [COST_COLUMN] : []),
      { header: "Venta USD", key: "sale", width: 16, format: "usd" },
      { header: "Actualizado", key: "updated", width: 13 },
    ],
    rows: cvs.map((cv) => ({
      code: cv.versionLabel,
      title: cv.title,
      customer: cv.customerName,
      areas: cv.areas.join(" / ") || null,
      sellers: cv.sellers.map((s) => s.name).join(" / ") || null,
      status: CV_STATUS_LABELS[cv.status],
      ...(showsCost && {
        cost: cv.totalCostUsd === null ? null : Number(cv.totalCostUsd),
      }),
      sale: Number(cv.totalSaleUsd),
      updated: date.format(new Date(cv.updatedAt)),
    })),
  };
}
