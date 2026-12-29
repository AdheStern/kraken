// src/features/dashboards/types.ts
// Tipos de presentación de los tableros (nunca entidades Prisma completas). Montos como texto con 2 decimales
// para no pasar por number (regla 3); tiempo en minutos enteros (regla 4).

import type { WaitSummary } from "@/domain/dashboards/customer-wait-summary";
import type { EngineerPerformance as EngineerPerformanceView } from "@/domain/dashboards/engineer-performance";
import type { UsageRow } from "@/domain/dashboards/hours-usage";
import type { SalesDimension } from "@/domain/dashboards/sales-breakdown";
import type { BreachCauseCount } from "@/domain/dashboards/sla-breach-causes";
import type { SlaCustomerRow } from "@/domain/dashboards/sla-by-customer";
import type { TermBagsSummary } from "@/domain/dashboards/term-bags";
import type { TermUsageRow } from "@/domain/dashboards/term-usage";
import type { TicketFlow } from "@/domain/dashboards/ticket-flow";
import type { BagSummary } from "@/features/hours/types";
import type { SlaBadgeData } from "@/features/sla/types";
import type { SlaBreachCause } from "@/generated/prisma/enums";

export type MoneyKpi = {
  valueUsd: string;
  previousUsd: string;
  variationPct: number | null;
  goalUsd: string | null;
  progressPct: number | null;
};

export type MinutesKpi = {
  minutes: number;
  previousMinutes: number;
  variationPct: number | null;
  goalMinutes: number | null;
  progressPct: number | null;
};

export type SalesBreakdownRow = {
  key: string | null;
  label: string;
  saleUsd: string;
  // Venta de las líneas con costo 0, que no entra al margen (§2.2).
  ownServicesUsd: string;
  // null = ninguna línea con costo: no hay margen que medir.
  marginUsd: string | null;
  marginPct: string | null;
  cvCount: number;
  termContracts: number;
  sharePct: number | null;
};

// Contratos por vigencia vendidos en el periodo (§2.4): cuántos, meses de soporte y venta, por duración.
export type TermContractsKpi = {
  count: number;
  previousCount: number;
  variationPct: number | null;
  months: number;
  saleUsd: string;
  byDuration: { months: number; count: number; saleUsd: string }[];
};

export type SalesMonth = {
  month: string;
  saleUsd: string;
  goalUsd: string | null;
};

export type SalesDashboard = {
  periodLabel: string;
  previousLabel: string;
  sales: MoneyKpi;
  margin: MoneyKpi & { marginPct: string | null };
  factor: string | null;
  ownServicesUsd: string;
  hoursSold: MinutesKpi;
  termContracts: TermContractsKpi;
  cvCount: number;
  monthly: SalesMonth[];
  breakdown: { dimension: SalesDimension; rows: SalesBreakdownRow[] };
};

export type PipelineStage = {
  status: "BORRADOR" | "EN_APROBACION" | "OBSERVADA";
  cvCount: number;
  saleUsd: string;
};

export type RenewalItem = {
  lineId: string;
  cvId: string;
  cvLabel: string;
  customerName: string;
  description: string;
  coverageEnd: string;
  daysLeft: number;
  saleUsd: string;
};

export type RenewalsView = {
  bands: { days: 30 | 60 | 90; count: number; saleUsd: string }[];
  items: RenewalItem[];
};

export type ApprovalTimes = {
  approvedCount: number;
  medianMinutes: number | null;
  oldestPending: {
    cvId: string;
    versionLabel: string;
    customerName: string;
    requestLabel: string;
    waitingMinutes: number;
  } | null;
};

export type HoursFlowView = {
  soldMinutes: number;
  consumedWeightedMinutes: number;
  consumedRealMinutes: number;
  expiredMinutes: number;
  surchargeMinutes: number;
  termUsedMinutes: number;
  // Tickets cerrados en el periodo que descontaron de un contrato por vigencia (decisión 2026-12-12).
  termTickets: number;
  pendingMinutes: number;
};

export type SlaView = { met: number; missed: number; pct: number | null };

export type UtilizationRow = {
  userId: string;
  name: string;
  loggedMinutes: number;
  capacityMinutes: number | null;
  pct: number | null;
};

// Uso de las horas vendidas por grupo (decisión 2026-11-05); las filas salen de hoursUsageBreakdown.
export type HoursUsageView = {
  byCustomer: UsageRow[];
  byTechnology: UsageRow[];
  byArea: UsageRow[];
};

// Uso de los contratos por vigencia por grupo (decisión 2026-12-12); las filas salen de termUsageBreakdown.
export type TermUsageView = {
  byCustomer: TermUsageRow[];
  byTechnology: TermUsageRow[];
  byArea: TermUsageRow[];
};

export type SlaWatchRow = {
  ticketId: string;
  number: number;
  title: string;
  customerName: string;
  ownerName: string | null;
  sla: SlaBadgeData;
};

// Foto de ahora, no del periodo (decisión 2026-12-12): los primeros de cada lista y cuántos son en total.
export type SlaWatchlistView = {
  dueSoon: { count: number; top: SlaWatchRow[] };
  overdue: { count: number; top: SlaWatchRow[] };
};

export type OperationsDashboard = {
  periodLabel: string;
  hours: HoursFlowView;
  bagsAtRisk: { count: number; top: BagSummary[] };
  // Contratos por vigencia activos hoy, con los de más uso primero (§2.4).
  termContracts: { summary: TermBagsSummary; top: BagSummary[] };
  // Tickets que entraron en el periodo, su % resuelto y los promedios de respuesta y resolución (§6).
  ticketFlow: TicketFlow;
  sla: { firstResponse: SlaView; resolution: SlaView };
  // Cumplimiento por cliente de los resueltos en el periodo, los de más incumplimientos primero (§2.7).
  slaByCustomer: SlaCustomerRow[];
  // Motivos de los incumplidos de los resueltos en el periodo; null = sin motivo (decisión 2026-12-12).
  slaBreachCauses: BreachCauseCount<SlaBreachCause>[];
  slaWatchlist: SlaWatchlistView;
  // Espera del cliente de los resueltos en el periodo (decisión 2026-12-12).
  customerWait: WaitSummary;
  openTickets: { status: string; count: number }[];
  medianResolutionMinutes: number | null;
  lateEntriesPct: number | null;
  outsideHoursPct: number | null;
  utilization: UtilizationRow[];
  hoursUsage: HoursUsageView;
  termUsage: TermUsageView;
  satisfaction: {
    answers: number;
    unanswered: number;
    responseRatePct: number | null;
    satisfiedPct: number | null;
    averageRating: number | null;
  };
};

export type WarehouseValue = {
  id: string;
  name: string;
  kind: string;
  valueUsd: string;
};

export type InventoryDashboard = {
  periodLabel: string;
  totalValueUsd: string;
  warehouses: WarehouseValue[];
  outboundUsd: string;
  openingUsd: string;
  closingUsd: string;
  turnover: string | null;
  transit: { transfers: number; valueUsd: string };
};

export type BoardKey =
  | "ventas"
  | "operacion"
  | "inventario"
  | "metas"
  | "ingenieros"
  | "activos";

// Desempeño por ingeniero (AGENTS.md §6): una fila del listado y su detalle. Sin montos (regla 12).
export type EngineerRow = {
  userId: string;
  name: string;
  loggedMinutes: number;
  outsidePct: number | null;
  utilizationPct: number | null;
  ownedResolved: number;
  participated: number;
  chargedMinutes: number;
  slaPct: number | null;
  medianResolutionMinutes: number | null;
  latePct: number | null;
  satisfiedPct: number | null;
};

export type EngineerTicketRow = {
  id: string;
  number: number;
  title: string;
  customerName: string;
  status: string;
  role: "ENCARGADO" | "SUBTAREA" | "COLABORADOR";
  myMinutes: number;
  chargedMinutes: number;
  slaMissed: boolean;
  createdAt: string;
  closedAt: string | null;
};

export type EngineerDetail = {
  periodLabel: string;
  userId: string;
  name: string;
  performance: Omit<EngineerPerformanceView, "minutesByTicket">;
  weeks: { weekStart: string; minutes: number }[];
  tickets: EngineerTicketRow[];
};
