// src/app/(app)/tickets/incidentes/page.tsx
// Incidentes mayores que el usuario ve, los activos primero, y el alta de uno nuevo (AGENTS.md §2.6 «Incidente
// mayor», §5 navegación; decisión 2026-12-10).
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { IncidentFormDialog } from "@/features/tickets/components/incidents/incident-form-dialog";
import { IncidentList } from "@/features/tickets/components/incidents/incident-list";
import { getIncidentFormOptions } from "@/features/tickets/queries/get-incident-form-options";
import { listMajorIncidents } from "@/features/tickets/queries/list-major-incidents";
import {
  canCreateMajorIncident,
  canSeeMajorIncidents,
} from "@/server/authz/major-incident-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Incidentes mayores" };

export default function MajorIncidentsPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/tickets"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Tickets
      </Link>
      <ModuleHeading
        title="Incidentes mayores"
        description="Una misma falla que afecta a varios clientes: avisa a todos a la vez y resuelve sus tickets en bloque. Cerrar sigue siendo ticket por ticket."
        actions={
          <Suspense fallback={null}>
            <NewIncidentAction />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Incidents />
      </Suspense>
    </main>
  );
}

async function NewIncidentAction() {
  const user = await requireUser();
  if (!canCreateMajorIncident(user)) return null;
  return <IncidentFormDialog options={await getIncidentFormOptions(user)} />;
}

async function Incidents() {
  const user = await requireUser();
  if (!canSeeMajorIncidents(user)) notFound();
  return <IncidentList incidents={await listMajorIncidents(user)} />;
}
