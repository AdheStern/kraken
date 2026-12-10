// src/app/(app)/admin/respuestas-predefinidas/nueva/page.tsx
// Alta de una respuesta predefinida en un área que el usuario gestiona (AGENTS.md §2.6).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { CannedResponseForm } from "@/features/tickets/components/canned-responses/canned-response-form";
import { getCannedResponseEditor } from "@/features/tickets/queries/get-canned-response-editor";
import { canManageAnyTicketTemplate } from "@/server/authz/ticket-template-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Nueva respuesta predefinida" };

export default function NewCannedResponsePage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink
        href="/admin/respuestas-predefinidas"
        label="Respuestas predefinidas"
      />
      <ModuleHeading title="Nueva respuesta predefinida" />
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
        <Editor />
      </Suspense>
    </main>
  );
}

async function Editor() {
  const user = await requireUser();
  if (!canManageAnyTicketTemplate(user)) notFound();
  const editor = await getCannedResponseEditor(user, null);
  if (!editor) notFound();
  return <CannedResponseForm areas={editor.areas} initial={null} />;
}
