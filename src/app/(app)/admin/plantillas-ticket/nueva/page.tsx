// src/app/(app)/admin/plantillas-ticket/nueva/page.tsx
// Alta de una plantilla de ticket en un área que el usuario gestiona (AGENTS.md §2.6).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { TicketTemplateForm } from "@/features/tickets/components/templates/ticket-template-form";
import { getTicketTemplateEditor } from "@/features/tickets/queries/get-ticket-template-editor";
import { canManageAnyTicketTemplate } from "@/server/authz/ticket-template-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Nueva plantilla de ticket" };

export default function NewTicketTemplatePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink
        href="/admin/plantillas-ticket"
        label="Plantillas de ticket"
      />
      <ModuleHeading title="Nueva plantilla de ticket" />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Editor />
      </Suspense>
    </main>
  );
}

async function Editor() {
  const user = await requireUser();
  if (!canManageAnyTicketTemplate(user)) notFound();
  const editor = await getTicketTemplateEditor(user, null);
  if (!editor) notFound();
  return <TicketTemplateForm areas={editor.areas} initial={null} />;
}
