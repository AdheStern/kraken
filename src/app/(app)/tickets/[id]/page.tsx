// src/app/(app)/tickets/[id]/page.tsx
// Detalle de un ticket: cabecera con sus acciones y pestañas de trabajo (AGENTS.md §5 "Detalle del ticket").
// Fuera del alcance del usuario responde 404 (§2.9 "Tickets: ver").

import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { z } from "zod";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTour } from "@/features/help/components/page-tour";
import { listTicketMaterials } from "@/features/inventory/queries/list-ticket-materials";
import { AutoRefresh } from "@/features/tickets/components/auto-refresh";
import { TicketIncidentBanner } from "@/features/tickets/components/incidents/ticket-incident-banner";
import { TicketActions } from "@/features/tickets/components/ticket-actions";
import { TicketHeader } from "@/features/tickets/components/ticket-header";
import { TicketTabs } from "@/features/tickets/components/ticket-tabs";
import { TicketTimer } from "@/features/tickets/components/ticket-timer";
import { getTicketBags } from "@/features/tickets/queries/get-ticket-bags";
import { getTicketDetail } from "@/features/tickets/queries/get-ticket-detail";
import { getTicketDocs } from "@/features/tickets/queries/get-ticket-docs";
import { getTicketIncident } from "@/features/tickets/queries/get-ticket-incident";
import { getTicketOriginLink } from "@/features/tickets/queries/get-ticket-origin-link";
import { getTicketSummary } from "@/features/tickets/queries/get-ticket-summary";
import { getTicketTime } from "@/features/tickets/queries/get-ticket-time";
import { listTicketCannedResponses } from "@/features/tickets/queries/list-ticket-canned-responses";
import { requireUser } from "@/server/session";

// POR QUÉ: cache() comparte la lectura del detalle entre el título de la pestaña y la página.
const loadTicketDetail = cache(getTicketDetail);

export async function generateMetadata({
  params,
}: PageProps<"/tickets/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!isUuid(id)) return { title: "Ticket" };
  const detail = await loadTicketDetail(await requireUser(), id);
  return {
    title: detail
      ? `#${detail.ticket.number} ${detail.ticket.title}`
      : "Ticket",
  };
}

export default function TicketPage({
  params,
  searchParams,
}: PageProps<"/tickets/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Suspense fallback={<Skeleton className="h-5 w-24" />}>
        <BackLink searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <FailedUploadsNotice searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Ticket params={params} />
      </Suspense>
    </main>
  );
}

async function BackLink({
  searchParams,
}: Pick<PageProps<"/tickets/[id]">, "searchParams">) {
  const { volver } = await searchParams;
  const { href, label } = await getTicketOriginLink(
    await requireUser(),
    volver,
  );
  return (
    <Link
      href={href}
      className="flex w-fit max-w-full items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

async function Ticket({ params }: Pick<PageProps<"/tickets/[id]">, "params">) {
  const { id } = await params;
  // TRAMPA: un id que no es uuid (p. ej. /tickets/nuevo) haría fallar la consulta con un 500 en vez de un 404.
  if (!isUuid(id)) notFound();
  const user = await requireUser();
  const [
    detail,
    bags,
    time,
    materials,
    summary,
    docs,
    cannedResponses,
    incident,
  ] = await Promise.all([
    loadTicketDetail(user, id),
    getTicketBags(user, id),
    getTicketTime(user, id),
    listTicketMaterials(user, id),
    getTicketSummary(user, id),
    getTicketDocs(user, id),
    listTicketCannedResponses(user, id),
    getTicketIncident(user, id),
  ]);
  if (!detail || !bags || !time || !materials || !docs) notFound();
  return (
    <>
      <AutoRefresh />
      <div className="-mb-3 flex justify-end">
        <PageTour id="ticket-detalle" />
      </div>
      {incident && <TicketIncidentBanner incident={incident} />}
      <TicketHeader
        ticket={detail.ticket}
        canRecordSlaBreach={detail.permissions.canManage}
        actions={
          <TicketActions
            ticket={detail.ticket}
            permissions={detail.permissions}
            engineers={detail.engineers}
            projection={bags.projection}
          />
        }
      />
      <TicketTimer ticketId={detail.ticket.id} time={time} />
      <TicketTabs
        detail={detail}
        bags={bags}
        time={time}
        materials={materials}
        summary={summary}
        docs={docs}
        cannedResponses={cannedResponses}
      />
    </>
  );
}

// POR QUÉ: el alta crea el ticket antes de subir sus adjuntos; lo que no subió se avisa aquí para reintentarlo.
async function FailedUploadsNotice({
  searchParams,
}: Pick<PageProps<"/tickets/[id]">, "searchParams">) {
  const { adjuntosFallidos } = await searchParams;
  if (typeof adjuntosFallidos !== "string" || !adjuntosFallidos) return null;
  return (
    <p
      role="alert"
      className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning"
    >
      El ticket se creó, pero no se subieron: {adjuntosFallidos}. Súbelos desde
      la pestaña Adjuntos.
    </p>
  );
}

function isUuid(id: string): boolean {
  return z.uuid().safeParse(id).success;
}
