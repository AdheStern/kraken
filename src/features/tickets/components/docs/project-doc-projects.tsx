// src/features/tickets/components/docs/project-doc-projects.tsx
// Pestaña Documentación de un proyecto de tickets: sus proyectos de documentación, que heredan sus tickets
// (AGENTS.md §2.10; decisión 2026-12-10).
"use client";

import { FolderOpen } from "lucide-react";
import { LinkedItems } from "@/components/links/linked-items";
import { linkProjectDocProject } from "../../actions/link-project-doc-project";
import { unlinkProjectDocProject } from "../../actions/unlink-project-doc-project";
import type { ProjectDocs } from "../../queries/get-project-docs";

type Props = { projectId: string; docs: ProjectDocs };

export function ProjectDocProjects({ projectId, docs }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Los tickets del proyecto ven estos proyectos de documentación y escriben
        en ellos sus lecciones aprendidas.
      </p>
      <LinkedItems
        id="project-doc-projects"
        title="Proyectos de documentación"
        icon={FolderOpen}
        items={docs.linked.map((p) => ({
          ...p,
          href: `/documentacion/${p.id}`,
          canUnlink: docs.canLink,
        }))}
        available={docs.available}
        canLink={docs.canLink}
        empty={
          docs.canLink && docs.available.length === 0
            ? "El cliente aún no tiene proyectos de documentación. Créalo en «Docs. de proyectos» y enlázalo aquí."
            : "Sin proyectos de documentación enlazados."
        }
        pickPlaceholder="Proyecto de documentación del cliente"
        onLink={(docProjectId) =>
          linkProjectDocProject({ projectId, docProjectId })
        }
        onUnlink={(docProjectId) =>
          unlinkProjectDocProject({ projectId, docProjectId })
        }
      />
    </div>
  );
}
