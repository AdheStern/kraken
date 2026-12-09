// src/app/(app)/admin/plantillas-ticket/page.tsx
// Plantillas de ticket que el usuario gestiona, por área (AGENTS.md §2.6, §5; decisión 2026-12-09).
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { TicketTemplateList } from "@/features/tickets/components/templates/ticket-template-list";
import { listTicketTemplates } from "@/features/tickets/queries/list-ticket-templates";
import { canManageAnyTicketTemplate } from "@/server/authz/ticket-template-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Plantillas de ticket" };

export default function TicketTemplatesPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink />
      <ModuleHeading
        title="Plantillas de ticket"
        description="Para los trabajos que se repiten: al crear un ticket se elige una y crea sus subtareas en orden, sin asignar. Editarla no cambia los tickets ya creados."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/plantillas-ticket/nueva" />}
          >
            <Plus aria-hidden="true" />
            Nueva plantilla
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Templates />
      </Suspense>
    </main>
  );
}

async function Templates() {
  const user = await requireUser();
  if (!canManageAnyTicketTemplate(user)) notFound();
  return <TicketTemplateList rows={await listTicketTemplates(user)} />;
}
