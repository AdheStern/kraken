// src/app/(app)/admin/respuestas-predefinidas/page.tsx
// Respuestas predefinidas que el usuario gestiona, por área (AGENTS.md §2.6, §5; decisión 2026-12-10).
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModuleHeading } from "@/components/app-shell/module-heading";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminBackLink } from "@/features/admin/components/admin-back-link";
import { CannedResponseList } from "@/features/tickets/components/canned-responses/canned-response-list";
import { listCannedResponses } from "@/features/tickets/queries/list-canned-responses";
import { canManageAnyTicketTemplate } from "@/server/authz/ticket-template-permissions";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Respuestas predefinidas" };

export default function CannedResponsesPage() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <AdminBackLink />
      <ModuleHeading
        title="Respuestas predefinidas"
        description="Textos que se repiten al comentar un ticket. Quien comenta elige una, la revisa y la envía; editarla no cambia los comentarios ya escritos."
        actions={
          <Button
            nativeButton={false}
            render={<Link href="/admin/respuestas-predefinidas/nueva" />}
          >
            <Plus aria-hidden="true" />
            Nueva respuesta
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
        <Responses />
      </Suspense>
    </main>
  );
}

async function Responses() {
  const user = await requireUser();
  if (!canManageAnyTicketTemplate(user)) notFound();
  return <CannedResponseList rows={await listCannedResponses(user)} />;
}
