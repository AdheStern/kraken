// src/app/(app)/tableros/operacion/page.tsx
// Tablero operativo: horas vendidas y consumidas, flujo de tickets, SLA con sus causas de incumplimiento, tickets,
// registros, bolsas en riesgo, contratos por vigencia
// y utilización por ingeniero (AGENTS.md §6). Sin montos; cada rol ve su alcance (§2.9 "Tableros").
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomerWaitPanel } from "@/features/dashboards/components/customer-wait-panel";
import { DashboardHeader } from "@/features/dashboards/components/dashboard-header";
import { HoursUsagePanel } from "@/features/dashboards/components/hours-usage-panel";
import { OperationsKpis } from "@/features/dashboards/components/operations-kpis";
import { OperationsPanels } from "@/features/dashboards/components/operations-panels";
import { SlaBreachCausesPanel } from "@/features/dashboards/components/sla-breach-causes-panel";
import { SlaByCustomerPanel } from "@/features/dashboards/components/sla-by-customer-panel";
import { SlaWatchlistPanel } from "@/features/dashboards/components/sla-watchlist-panel";
import { TermContractsOpsPanel } from "@/features/dashboards/components/term-contracts-ops-panel";
import { TicketFlowKpis } from "@/features/dashboards/components/ticket-flow-kpis";
import { UtilizationTable } from "@/features/dashboards/components/utilization-table";
import { getOperationsDashboard } from "@/features/dashboards/queries/get-operations-dashboard";
import { loadDashboardContext } from "@/features/dashboards/queries/load-dashboard-context";
import { canSeeOperationsDashboard } from "@/server/authz/dashboard-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Tablero de operación" };

// POR QUÉ: por defecto el tablero muestra solo clientes; se dice cuando incluye el trabajo interno (2026-12-12).
const ORIGIN_NOTE = {
  CLIENTES: "",
  INTERNOS: " (solo tickets internos)",
  TODOS: " (clientes e internos)",
} as const;

export default function OperationsBoardPage({
  searchParams,
}: PageProps<"/tableros/operacion">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <OperationsBoard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function OperationsBoard({
  searchParams,
}: Pick<PageProps<"/tableros/operacion">, "searchParams">) {
  const user = await requireUser();
  if (!canSeeOperationsDashboard(user)) notFound();
  const context = await loadDashboardContext(
    user,
    await searchParams,
    undefined,
    { withCustomers: true },
  );
  const board = await getOperationsDashboard(user, context.filters);
  return (
    <>
      <DashboardHeader
        context={context}
        active="operacion"
        exportHref={`/api/dashboards/operacion/export.xlsx?${context.query}`}
        description={`Horas, tickets y SLA de ${board.periodLabel}${ORIGIN_NOTE[context.filters.customerId ? "CLIENTES" : context.filters.origin]}; las bolsas en riesgo son las de hoy.`}
      />
      <OperationsKpis board={board} />
      <TicketFlowKpis flow={board.ticketFlow} />
      <SlaWatchlistPanel watchlist={board.slaWatchlist} />
      <OperationsPanels board={board} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <SlaByCustomerPanel rows={board.slaByCustomer} />
        <SlaBreachCausesPanel rows={board.slaBreachCauses} />
      </div>
      <CustomerWaitPanel wait={board.customerWait} />
      <TermContractsOpsPanel board={board} />
      <HoursUsagePanel
        usage={board.hoursUsage}
        terms={board.termUsage}
        periodLabel={board.periodLabel}
      />
      <UtilizationTable rows={board.utilization} />
    </>
  );
}
