// src/app/(app)/documentacion/[id]/page.tsx
// Detalle de un proyecto de documentación: su cabecera editable, como la del CV, los proyectos de tickets enlazados
// y una carpeta por fase con sus documentos (AGENTS.md §2.10).
// Fuera del alcance del usuario responde 404.
import { ArrowLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { DocPhaseSections } from "@/features/documentation/components/doc-phase-sections";
import { DocProjectForm } from "@/features/documentation/components/doc-project-form";
import { getDocProject } from "@/features/documentation/queries/get-doc-project";
import { getDocProjectFormOptions } from "@/features/documentation/queries/get-doc-project-form-options";
import { getDocProjectPhases } from "@/features/documentation/queries/get-doc-project-phases";
import { DocProjectTicketProjects } from "@/features/tickets/components/docs/doc-project-ticket-projects";
import { getDocProjectTicketProjects } from "@/features/tickets/queries/get-doc-project-ticket-projects";
import { canUseDocumentation } from "@/server/authz/documentation-permissions";
import { requireUser } from "@/server/session";

// POR QUÉ: cache() comparte la lectura entre el título de la pestaña y la página.
const loadDocProject = cache(async (id: string) => {
  const user = await requireUser();
  return canUseDocumentation(user) ? getDocProject(user, id) : null;
});

export async function generateMetadata({
  params,
}: PageProps<"/documentacion/[id]">): Promise<Metadata> {
  const project = await loadDocProject((await params).id);
  return { title: project?.name ?? "Proyecto de documentación" };
}

export default function DocProjectPage({
  params,
}: PageProps<"/documentacion/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6">
      <Link
        href="/documentacion"
        className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Docs. de proyectos
      </Link>
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Project params={params} />
      </Suspense>
    </main>
  );
}

async function Project({
  params,
}: Pick<PageProps<"/documentacion/[id]">, "params">) {
  const user = await requireUser();
  const [project, options] = await Promise.all([
    loadDocProject((await params).id),
    getDocProjectFormOptions(),
  ]);
  if (!project) notFound();
  const { projectId, ...values } = project.header;
  const [phases, ticketProjects] = await Promise.all([
    getDocProjectPhases(user, project.id),
    getDocProjectTicketProjects(user, {
      id: project.id,
      customerId: values.customerId,
    }),
  ]);
  return (
    <>
      <ModuleHeading
        title={project.name}
        description={[
          project.customerName,
          `Encargado: ${project.ownerName}`,
          ...project.technologies,
        ].join(" · ")}
      />
      <details className="group kr-surface rounded-xl">
        <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <ChevronRight
            className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
            aria-hidden="true"
          />
          Cabecera
          <span className="font-normal text-muted-foreground">
            cliente, contacto, tecnologías y encargado
          </span>
        </summary>
        <div className="border-t border-border/60 p-4 sm:p-6">
          <DocProjectForm
            options={options}
            project={{ id: projectId, values }}
          />
        </div>
      </details>
      {(ticketProjects.linked.length > 0 ||
        ticketProjects.available.length > 0) && (
        <DocProjectTicketProjects
          docProjectId={project.id}
          data={ticketProjects}
        />
      )}
      <DocPhaseSections projectId={project.id} data={phases} />
    </>
  );
}
