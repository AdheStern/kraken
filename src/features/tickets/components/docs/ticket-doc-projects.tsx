// src/features/tickets/components/docs/ticket-doc-projects.tsx
// Proyectos de documentación de un ticket: los suyos, que se quitan aquí, y los heredados de su proyecto de tickets,
// que se quitan desde el proyecto (AGENTS.md §2.10; decisiones 2026-12-09 y 2026-12-10).
"use client";

import { FolderOpen } from "lucide-react";
import Link from "next/link";
import { LinkedItems } from "@/components/links/linked-items";
import { linkTicketDocProject } from "../../actions/link-ticket-doc-project";
import { unlinkTicketDocProject } from "../../actions/unlink-ticket-doc-project";
import type { TicketDocs } from "../../queries/get-ticket-docs";

type Props = { ticketId: string; docs: TicketDocs };

export function TicketDocProjects({ ticketId, docs }: Props) {
  const items = docs.linked.map((p) => ({
    id: p.id,
    label: p.label,
    href: `/documentacion/${p.id}`,
    note: p.fromProject ? `Desde el proyecto ${p.fromProject}` : null,
    canUnlink: docs.canLink && p.isDirect,
  }));
  return (
    <LinkedItems
      id="ticket-doc-projects"
      title="Proyectos de documentación"
      icon={FolderOpen}
      items={items}
      available={docs.available}
      canLink={docs.canLink}
      empty={emptyText(docs)}
      pickPlaceholder="Proyecto de documentación del cliente"
      onLink={(projectId) => linkTicketDocProject({ ticketId, projectId })}
      onUnlink={(projectId) => unlinkTicketDocProject({ ticketId, projectId })}
    />
  );
}

function emptyText(docs: TicketDocs) {
  if (!docs.canLink) return "Sin proyectos enlazados.";
  if (docs.available.length > 0)
    return "Sin proyectos enlazados. Enlaza el proyecto de documentación del cliente para dejar ahí lo que se aprendió.";
  return (
    <>
      El cliente aún no tiene proyectos de documentación.{" "}
      <Link
        href="/documentacion"
        className="text-primary underline-offset-4 hover:underline"
      >
        Crea uno en Docs. de proyectos
      </Link>
      .
    </>
  );
}
