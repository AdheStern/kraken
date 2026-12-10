// src/app/(app)/admin/respuestas-predefinidas/[id]/page.tsx
// Edición de una respuesta predefinida, con su baja o reactivación (AGENTS.md §2.6).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { CannedResponseActiveButton } from "@/features/tickets/components/canned-responses/canned-response-active-button";
import { CannedResponseForm } from "@/features/tickets/components/canned-responses/canned-response-form";
import { getCannedResponseEditor } from "@/features/tickets/queries/get-canned-response-editor";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Respuesta predefinida" };

export default function CannedResponsePage({
  params,
}: PageProps<"/admin/respuestas-predefinidas/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink
        href="/admin/respuestas-predefinidas"
        label="Respuestas predefinidas"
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
  const editor = await getCannedResponseEditor(user, id);
  if (!editor?.response) notFound();
  const { response } = editor;
  return (
    <>
      <ModuleHeading
        title={response.name}
        description={
          response.isActive
            ? undefined
            : "Dada de baja: no se ofrece al comentar."
        }
        actions={
          <CannedResponseActiveButton id={id} isActive={response.isActive} />
        }
      />
      <CannedResponseForm areas={editor.areas} initial={response} />
    </>
  );
}
