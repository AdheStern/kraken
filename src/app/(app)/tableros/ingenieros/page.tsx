// src/app/(app)/tableros/ingenieros/page.tsx
// Tablero de ingenieros: atenciones del equipo en el año y desempeño por ingeniero del periodo; en «Carga de la
// semana» (?vista=carga&semana=), el calendario con los tickets de cada día y el trabajo abierto. Cada rol con su
// alcance (AGENTS.md §6, decisión 2026-12-10). El ingeniero entra directo a su propio detalle.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AttentionActivityCard } from "@/features/dashboards/components/attention-activity-card";
import { DashboardHeader } from "@/features/dashboards/components/dashboard-header";
import { EngineerViewTabs } from "@/features/dashboards/components/engineer-view-tabs";
import { EngineersTable } from "@/features/dashboards/components/engineers-table";
import { WeeklyLoadNav } from "@/features/dashboards/components/weekly-load-nav";
import { WeeklyLoadTable } from "@/features/dashboards/components/weekly-load-table";
import { toEngineerSort } from "@/features/dashboards/engineer-sort";
import { getTeamActivity } from "@/features/dashboards/queries/get-engineer-activity";
import { getEngineersDashboard } from "@/features/dashboards/queries/get-engineers-dashboard";
import { getWeeklyLoad } from "@/features/dashboards/queries/get-weekly-load";
import {
  type DashboardContext,
  loadDashboardContext,
} from "@/features/dashboards/queries/load-dashboard-context";
import {
  canSeeEngineersDashboard,
  seesOtherEngineers,
} from "@/server/authz/dashboard-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Tablero de ingenieros" };

export default function EngineersBoardPage({
  searchParams,
}: PageProps<"/tableros/ingenieros">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <EngineersBoard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EngineersBoard({
  searchParams,
}: Pick<PageProps<"/tableros/ingenieros">, "searchParams">) {
  const user = await requireUser();
  if (!canSeeEngineersDashboard(user)) notFound();
  const params = await searchParams;
  const context = await loadDashboardContext(user, params);
  if (!seesOtherEngineers(user))
    redirect(
      `/tableros/ingenieros/${user.id}${context.query ? `?${context.query}` : ""}`,
    );
  if (params.vista === "carga")
    return (
      <WeeklyLoadView
        user={user}
        context={context}
        week={typeof params.semana === "string" ? params.semana : undefined}
      />
    );
  const board = await getEngineersDashboard(user, context.filters);
  const team = await getTeamActivity(user, context.filters.areaId);
  return (
    <>
      <DashboardHeader
        context={context}
        active="ingenieros"
        exportHref={`/api/dashboards/ingenieros/export.xlsx?${context.query}`}
        description={`Tiempo, tickets y SLA de cada ingeniero en ${board.periodLabel}. Abre uno para ver su detalle y sus tickets.`}
      />
      <EngineerViewTabs active="desempeno" query={context.query} />
      {team && (
        <AttentionActivityCard
          title="Atenciones del equipo"
          activity={team}
          emptyText="el equipo aún no tiene atenciones. Cada ticket en que un ingeniero registra tiempo en un día suma una."
        />
      )}
      <EngineersTable
        rows={board.rows}
        query={context.query}
        sort={toEngineerSort(params.orden, params.dir)}
      />
    </>
  );
}

async function WeeklyLoadView({
  user,
  context,
  week,
}: {
  user: SessionUser;
  context: DashboardContext;
  week: string | undefined;
}) {
  const load = await getWeeklyLoad(user, {
    week,
    areaId: context.filters.areaId,
  });
  return (
    <>
      <DashboardHeader
        context={context}
        active="ingenieros"
        showPeriod={false}
        description="Los tickets que trabajó cada ingeniero cada día, sus horas y el trabajo que tiene abierto. Abre uno para ver su detalle y sus atenciones del año."
      />
      <EngineerViewTabs active="carga" query={context.query} />
      <WeeklyLoadNav load={load} area={context.filters.areaId} />
      <WeeklyLoadTable load={load} query={context.query} />
    </>
  );
}
