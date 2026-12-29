// src/features/dashboards/export/board-sheets.ts
// Lo que muestra cada tablero, en hojas para Excel: resumen, serie y desglose de ventas; utilización y tickets de
// operación; almacenes de inventario (AGENTS.md §6 "exportación"). Mismos datos, mismo alcance que la pantalla.
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type {
  InventoryDashboard,
  OperationsDashboard,
  SalesDashboard,
} from "../types";
import { customerWaitSheet } from "./customer-wait-sheet";
import { slaBreachCauseSheet } from "./sla-breach-cause-sheet";
import { slaCustomerSheet } from "./sla-customer-sheet";
import { termUsageSheet } from "./term-usage-sheet";
import { usageSheet } from "./usage-sheet";

// POR QUÉ: el monto llega como texto exacto; Excel guarda números y el formato de celda muestra 2 decimales.
const n = (value: string | null) => (value === null ? null : Number(value));
const hours = (minutes: number) => Math.round((minutes / 60) * 100) / 100;

const SUMMARY_COLUMNS = [
  { header: "Indicador", key: "label", width: 34 },
  { header: "Valor", key: "value", width: 18 },
  { header: "Detalle", key: "detail", width: 40 },
];

export function salesSheets(board: SalesDashboard): SheetSpec[] {
  return [
    {
      name: `Resumen ${board.periodLabel}`,
      columns: SUMMARY_COLUMNS,
      rows: [
        {
          label: "Ventas aprobadas (US$)",
          value: n(board.sales.valueUsd),
          detail: `Meta: ${board.sales.goalUsd ?? "—"}`,
        },
        {
          label: "Margen bruto (US$)",
          value: n(board.margin.valueUsd),
          detail: `${board.margin.marginPct ?? "—"}%`,
        },
        {
          label: "Factor ponderado",
          value: n(board.factor),
          detail: "Solo líneas con costo",
        },
        {
          label: "Servicios propios (US$)",
          value: n(board.ownServicesUsd),
          detail: "",
        },
        {
          label: "Horas vendidas",
          value: hours(board.hoursSold.minutes),
          detail: "En horas",
        },
        {
          label: "Contratos por vigencia",
          value: board.termContracts.count,
          detail: `${board.termContracts.months} meses · US$ ${board.termContracts.saleUsd}`,
        },
        { label: "CV cerrados", value: board.cvCount, detail: "" },
      ],
    },
    {
      name: "Por mes",
      columns: [
        { header: "Mes", key: "month", width: 12 },
        { header: "Ventas (US$)", key: "sale", format: "usd" },
        { header: "Meta (US$)", key: "goal", format: "usd" },
      ],
      rows: board.monthly.map((m) => ({
        month: m.month,
        sale: n(m.saleUsd),
        goal: n(m.goalUsd),
      })),
    },
    {
      name: `Desglose ${board.breakdown.dimension.toLowerCase()}`,
      columns: [
        { header: "Grupo", key: "label", width: 34 },
        { header: "Ventas (US$)", key: "sale", format: "usd" },
        { header: "Servicios (US$)", key: "services", format: "usd" },
        { header: "Margen (US$)", key: "margin", format: "usd" },
        { header: "Margen %", key: "marginPct", format: "pct" },
        { header: "Participación %", key: "share", format: "pct" },
        { header: "CV", key: "cvs", format: "int" },
      ],
      rows: board.breakdown.rows.map((r) => ({
        label: r.label,
        sale: n(r.saleUsd),
        services: n(r.ownServicesUsd),
        margin: n(r.marginUsd),
        marginPct: n(r.marginPct),
        share: r.sharePct,
        cvs: r.cvCount,
      })),
    },
  ];
}

export function operationsSheets(board: OperationsDashboard): SheetSpec[] {
  const { hours: h, sla, ticketFlow: flow } = board;
  const avgHours = (m: number | null) => (m === null ? null : hours(m));
  return [
    {
      name: `Resumen ${board.periodLabel}`,
      columns: [
        { header: "Indicador", key: "label", width: 40 },
        { header: "Valor", key: "value", width: 14 },
      ],
      rows: [
        { label: "Horas vendidas", value: hours(h.soldMinutes) },
        {
          label: "Horas descontadas (ponderadas)",
          value: hours(h.consumedWeightedMinutes),
        },
        {
          label: "Horas reales de tickets cerrados",
          value: hours(h.consumedRealMinutes),
        },
        { label: "Horas vencidas sin usar", value: hours(h.expiredMinutes) },
        { label: "Horas pendientes sin bolsa", value: hours(h.pendingMinutes) },
        { label: "Tickets que entraron", value: flow.created },
        {
          label: "Resolución de los que entraron %",
          value: flow.resolutionPct,
        },
        {
          label: "Tiempo promedio de respuesta (h)",
          value: avgHours(flow.avgFirstResponseMinutes),
        },
        {
          label: "Tiempo promedio de resolución (h)",
          value: avgHours(flow.avgResolutionMinutes),
        },
        { label: "SLA de resolución %", value: sla.resolution.pct },
        { label: "SLA de primera respuesta %", value: sla.firstResponse.pct },
        { label: "Fuera de horario %", value: board.outsideHoursPct },
        { label: "Registros tardíos %", value: board.lateEntriesPct },
        { label: "Bolsas en riesgo hoy", value: board.bagsAtRisk.count },
        {
          label: "Contratos por vigencia activos hoy",
          value: board.termContracts.summary.active,
        },
        {
          label: "Horas descontadas en contratos por vigencia",
          value: hours(h.termUsedMinutes),
        },
        {
          label: "Tickets que descontaron de un contrato por vigencia",
          value: h.termTickets,
        },
        {
          label: "Clientes conformes %",
          value: board.satisfaction.satisfiedPct,
        },
        {
          label: "Nota media (1 a 5)",
          value: board.satisfaction.averageRating,
        },
        {
          label: "Resoluciones sin respuesta del cliente",
          value: board.satisfaction.unanswered,
        },
      ],
    },
    {
      name: "Utilización",
      columns: [
        { header: "Ingeniero", key: "name", width: 34 },
        { header: "Horas registradas", key: "logged" },
        { header: "Horas hábiles", key: "capacity" },
        { header: "Utilización %", key: "pct", format: "pct" },
      ],
      rows: board.utilization.map((u) => ({
        name: u.name,
        logged: hours(u.loggedMinutes),
        capacity: u.capacityMinutes === null ? null : hours(u.capacityMinutes),
        pct: u.pct,
      })),
    },
    usageSheet(board.hoursUsage),
    termUsageSheet(board.termUsage, board.periodLabel),
    slaCustomerSheet(board.slaByCustomer),
    slaBreachCauseSheet(board.slaBreachCauses),
    customerWaitSheet(board.customerWait),
  ];
}

export function inventorySheets(board: InventoryDashboard): SheetSpec[] {
  return [
    {
      name: `Resumen ${board.periodLabel}`,
      columns: SUMMARY_COLUMNS,
      rows: [
        {
          label: "Valor del inventario hoy (US$)",
          value: n(board.totalValueUsd),
          detail: "",
        },
        {
          label: "Salidas netas (US$)",
          value: n(board.outboundUsd),
          detail: "Salidas menos devoluciones",
        },
        {
          label: "Valor al inicio (US$)",
          value: n(board.openingUsd),
          detail: "",
        },
        {
          label: "Valor al cierre (US$)",
          value: n(board.closingUsd),
          detail: "",
        },
        {
          label: "Rotación",
          value: n(board.turnover),
          detail: "Salidas ÷ valor promedio",
        },
        {
          label: "En tránsito (US$)",
          value: n(board.transit.valueUsd),
          detail: `${board.transit.transfers} traspasos`,
        },
      ],
    },
    {
      name: "Almacenes",
      columns: [
        { header: "Almacén", key: "name", width: 34 },
        { header: "Valor (US$)", key: "value", format: "usd" },
      ],
      rows: board.warehouses.map((w) => ({
        name: w.name,
        value: n(w.valueUsd),
      })),
    },
  ];
}
