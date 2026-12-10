// src/app/(app)/tickets/incidentes/[id]/page.tsx
// Detalle de un incidente mayor: cabecera, tickets afectados, actualizaciones y, a quien lo gestiona, enlazar,
// crear tickets, publicar y resolver (AGENTS.md §2.6 «Incidente mayor»). Fuera del alcance responde 404.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateIncidentTicketsDialog } from "@/features/tickets/components/incidents/create-incident-tickets-dialog";
import { IncidentFormDialog } from "@/features/tickets/components/incidents/incident-form-dialog";
import { IncidentHeader } from "@/features/tickets/components/incidents/incident-header";
import { IncidentTicketsTable } from "@/features/tickets/components/incidents/incident-tickets-table";
import { IncidentUpdates } from "@/features/tickets/components/incidents/incident-updates";
import { LinkTicketDialog } from "@/features/tickets/components/incidents/link-ticket-dialog";
import { ResolveIncidentDialog } from "@/features/tickets/components/incidents/resolve-incident-dialog";
import { getIncidentFormOptions } from "@/features/tickets/queries/get-incident-form-options";
import { getMajorIncident } from "@/features/tickets/queries/get-major-incident";
import { listLinkableTickets } from "@/features/tickets/queries/list-linkable-tickets";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Incidente mayor" };

export default function MajorIncidentPage({
  params,
}: PageProps<"/tickets/incidentes/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/tickets/incidentes"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Incidentes mayores
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Incident params={params} />
      </Suspense>
    </main>
  );
}

async function Incident({
  params,
}: Pick<PageProps<"/tickets/incidentes/[id]">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireUser();
  const incident = await getMajorIncident(user, id);
  if (!incident) notFound();
  // POR QUÉ: la cuenta que no gestiona el incidente no carga catálogos ni tickets enlazables.
  const [options, linkable] = incident.canManage
    ? await Promise.all([
        getIncidentFormOptions(user),
        listLinkableTickets(user),
      ])
    : [null, []];
  return (
    <>
      <IncidentHeader
        incident={incident}
        actions={
          options && (
            <>
              <IncidentFormDialog
                options={options}
                incident={{
                  id: incident.id,
                  values: {
                    title: incident.title,
                    publicDescription: incident.publicDescription,
                    internalNotes: incident.internalNotes ?? "",
                    technologyId: incident.technologyId,
                    areaIds: incident.areaIds,
                    priority: incident.priority,
                  },
                }}
              />
              <ResolveIncidentDialog
                incidentId={incident.id}
                preview={incident.preview}
              />
            </>
          )
        }
      />
      <IncidentTicketsTable
        incident={incident}
        actions={
          options && (
            <>
              <LinkTicketDialog incidentId={incident.id} tickets={linkable} />
              <CreateIncidentTicketsDialog
                incidentId={incident.id}
                areaIds={incident.areaIds}
                options={options}
              />
            </>
          )
        }
      />
      <IncidentUpdates incident={incident} />
    </>
  );
}
