// src/app/(app)/admin/plantillas-ticket/[id]/page.tsx
// Edición de una plantilla de ticket, con su baja o reactivación (AGENTS.md §2.6).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { TemplateActiveButton } from "@/features/tickets/components/templates/template-active-button";
import { TicketTemplateForm } from "@/features/tickets/components/templates/ticket-template-form";
import { getTicketTemplateEditor } from "@/features/tickets/queries/get-ticket-template-editor";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Plantilla de ticket" };

export default function TicketTemplatePage({
  params,
}: PageProps<"/admin/plantillas-ticket/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink
        href="/admin/plantillas-ticket"
        label="Plantillas de ticket"
      />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Editor params={params} />
      </Suspense>
    </main>
  );
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, requireUser()]);
  if (!z.uuid().safeParse(id).success) notFound();
  const editor = await getTicketTemplateEditor(user, id);
  if (!editor?.template) notFound();
  const { template } = editor;
  return (
    <>
      <ModuleHeading
        title={template.name}
        description={
          template.isActive
            ? undefined
            : "Dada de baja: no se ofrece al crear tickets."
        }
        actions={<TemplateActiveButton id={id} isActive={template.isActive} />}
      />
      <TicketTemplateForm areas={editor.areas} initial={template} />
    </>
  );
}
