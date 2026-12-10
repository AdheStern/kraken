// src/features/tickets/components/docs/doc-project-ticket-projects.tsx
// Proyectos de tickets enlazados a un proyecto de documentación, visto desde la documentación (AGENTS.md §2.10;
// decisión 2026-12-10).
"use client";

import { FolderKanban } from "lucide-react";
import { LinkedItems } from "@/components/links/linked-items";
import { linkProjectDocProject } from "../../actions/link-project-doc-project";
import { unlinkProjectDocProject } from "../../actions/unlink-project-doc-project";
import type { DocProjectTicketProjects as Data } from "../../queries/get-doc-project-ticket-projects";

type Props = { docProjectId: string; data: Data };

export function DocProjectTicketProjects({ docProjectId, data }: Props) {
  return (
    <div className="kr-surface rounded-xl p-4">
      <LinkedItems
        id="doc-project-ticket-projects"
        title="Proyectos de tickets"
        icon={FolderKanban}
        items={data.linked}
        available={data.available}
        canLink={data.available.length > 0}
        empty="Sin proyectos de tickets enlazados. Sus tickets escribirían aquí sus lecciones aprendidas."
        pickPlaceholder="Proyecto de tickets del cliente"
        onLink={(projectId) =>
          linkProjectDocProject({ projectId, docProjectId })
        }
        onUnlink={(projectId) =>
          unlinkProjectDocProject({ projectId, docProjectId })
        }
      />
    </div>
  );
}
