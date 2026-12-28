// src/app/(app)/tickets/proyectos/[id]/page.tsx
// Detalle de un proyecto: cabecera, alta de ticket prellenada con su cliente, áreas y bolsa, y pestañas de
// resumen, tickets, bolsas que sus tickets pueden usar y documentación que heredan (AGENTS.md §2.6, §2.4, §2.10, §5).
// Fuera del alcance responde 404.
import { ArrowLeft, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EngineerWeekChart } from "@/features/dashboards/components/engineer-week-chart";
import { BagCard } from "@/features/hours/components/bag-card";
import { listHourBags } from "@/features/hours/queries/list-hour-bags";
import { ProjectDocProjects } from "@/features/tickets/components/docs/project-doc-projects";
import { ProjectHeader } from "@/features/tickets/components/project-header";
import { ProjectSummaryPanel } from "@/features/tickets/components/project-summary-panel";
import { ProjectTicketAction } from "@/features/tickets/components/project-ticket-action";
import { TicketBoard } from "@/features/tickets/components/ticket-board";
import { TicketExportLink } from "@/features/tickets/components/ticket-export-link";
import { TicketListTable } from "@/features/tickets/components/ticket-list-table";
import { TicketViewToggle } from "@/features/tickets/components/ticket-view-toggle";
import { getProjectDetail } from "@/features/tickets/queries/get-project-detail";
import { getProjectDocs } from "@/features/tickets/queries/get-project-docs";
import { getProjectSummary } from "@/features/tickets/queries/get-project-summary";
import { getTicketFormOptions } from "@/features/tickets/queries/get-ticket-form-options";
import { listTickets } from "@/features/tickets/queries/list-tickets";
import { listTicketsPage } from "@/features/tickets/queries/list-tickets-page";
import { parseTicketListParams } from "@/features/tickets/schemas/ticket-list-params";
import { toOriginPath } from "@/features/tickets/ticket-origin";
import type { ProjectDetailView } from "@/features/tickets/types";
import { toQueryString } from "@/lib/to-query-string";
import { requireUser } from "@/server/session";

const TABS = ["resumen", "tickets", "bolsas", "documentacion"] as const;

// POR QUÉ: cache() comparte la lectura entre el título de la pestaña y la página.
const loadProject = cache(async (id: string) =>
  getProjectDetail(await requireUser(), id),
);

export async function generateMetadata({
  params,
}: PageProps<"/tickets/proyectos/[id]">): Promise<Metadata> {
  const project = await loadProject((await params).id);
  return { title: project?.name ?? "Proyecto" };
}

export default function ProjectPage({
  params,
  searchParams,
}: PageProps<"/tickets/proyectos/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-[1720px] flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/tickets/proyectos"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Proyectos
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Project params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Project({
  params,
  searchParams,
}: PageProps<"/tickets/proyectos/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const project = await loadProject(id);
  if (!project) notFound();
  const tab = TABS.find((t) => t === query.pestana) ?? "resumen";
  return (
    <>
      <ProjectHeader
        project={project}
        tab={tab}
        action={
          project.canManage && project.status === "ACTIVO" ? (
            <NewTicket project={project} />
          ) : null
        }
      />
      {tab === "resumen" && <ProjectSummary project={project} />}
      {tab === "tickets" && <ProjectTickets project={project} query={query} />}
      {tab === "bolsas" && <ProjectBags project={project} />}
      {tab === "documentacion" && <ProjectDocs project={project} />}
    </>
  );
}

async function ProjectSummary({ project }: { project: ProjectDetailView }) {
  const summary = await getProjectSummary(await requireUser(), project.id);
  return (
    <ProjectSummaryPanel
      summary={summary}
      weekChart={<EngineerWeekChart weeks={summary.weeks} />}
    />
  );
}

async function NewTicket({ project }: { project: ProjectDetailView }) {
  const options = await getTicketFormOptions(await requireUser());
  return (
    <>
      <Link
        href={`/tickets/carga-historica?proyecto=${project.id}`}
        className={buttonVariants({ variant: "outline" })}
      >
        <History aria-hidden="true" />
        Cargar trabajo previo
      </Link>
      <ProjectTicketAction project={project} options={options} />
    </>
  );
}

async function ProjectTickets({
  project,
  query,
}: {
  project: ProjectDetailView;
  query: Record<string, string | string[] | undefined>;
}) {
  const user = await requireUser();
  const list = parseTicketListParams(query);
  const basePath = `/tickets/proyectos/${project.id}`;
  const queryString = toQueryString(query);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <TicketViewToggle
          mode={list.mode}
          basePath={basePath}
          query={queryString}
        />
        {list.mode === "lista" && (
          <TicketExportLink query={queryString} projectId={project.id} />
        )}
      </div>
      {list.mode === "lista" ? (
        <TicketListTable
          page={await listTicketsPage(user, list, project.id)}
          sort={list.sort}
          basePath={basePath}
          query={queryString}
          isFiltered={false}
        />
      ) : (
        <TicketBoard
          tickets={await listTickets(user, { projectId: project.id })}
          from={toOriginPath(basePath, queryString)}
          isFiltered={false}
        />
      )}
    </>
  );
}

async function ProjectDocs({ project }: { project: ProjectDetailView }) {
  const docs = await getProjectDocs(await requireUser(), project);
  return <ProjectDocProjects projectId={project.id} docs={docs} />;
}

async function ProjectBags({ project }: { project: ProjectDetailView }) {
  const user = await requireUser();
  const bags = await listHourBags(user, { project });
  if (bags.length === 0)
    return (
      <KrakenEmpty title="Este proyecto no tiene bolsas que pueda usar">
        Las bolsas nacen al aprobar un CV con horas de servicio para el
        proyecto, para sus áreas o generales del cliente.
      </KrakenEmpty>
    );
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {bags.map((bag) => (
        <BagCard key={bag.id} bag={bag} />
      ))}
    </ul>
  );
}
