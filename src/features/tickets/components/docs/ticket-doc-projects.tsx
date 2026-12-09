// src/features/tickets/components/docs/ticket-doc-projects.tsx
// Proyectos de documentación enlazados a un ticket: abrirlos, quitarlos y enlazar otro del mismo cliente
// (AGENTS.md §2.10; decisión 2026-12-09).
"use client";

import { FolderOpen, Link2, Unlink } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { Button } from "@/components/ui/button";
import { linkTicketDocProject } from "../../actions/link-ticket-doc-project";
import { unlinkTicketDocProject } from "../../actions/unlink-ticket-doc-project";
import type { TicketDocs } from "../../queries/get-ticket-docs";
import { useTicketAction } from "../use-ticket-action";

type Props = { ticketId: string; docs: TicketDocs };

export function TicketDocProjects({ ticketId, docs }: Props) {
  const { run, isPending, error } = useTicketAction();
  const [projectId, setProjectId] = useState<string | null>(null);
  const link = async () => {
    if (!projectId) return;
    if (await run(() => linkTicketDocProject({ ticketId, projectId })))
      setProjectId(null);
  };
  return (
    <section className="grid gap-2" aria-labelledby="ticket-doc-projects">
      <h3
        id="ticket-doc-projects"
        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        Proyectos de documentación
      </h3>
      {docs.linked.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {docs.canLink
            ? "Sin proyectos enlazados. Enlaza el proyecto de documentación del cliente para dejar ahí lo que se aprendió."
            : "Sin proyectos enlazados."}
        </p>
      ) : (
        <ul className="kr-solid divide-y divide-border/60 rounded-xl">
          {docs.linked.map((project) => (
            <li
              key={project.id}
              className="flex items-center gap-3 px-4 py-2.5 text-sm"
            >
              <FolderOpen
                className="size-4 shrink-0 text-primary"
                aria-hidden="true"
              />
              <Link
                href={`/documentacion/${project.id}`}
                className="min-w-0 flex-1 truncate font-medium underline-offset-4 hover:underline"
              >
                {project.label}
              </Link>
              {docs.canLink && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Quitar el enlace con ${project.label}`}
                  disabled={isPending}
                  onClick={() =>
                    run(() =>
                      unlinkTicketDocProject({
                        ticketId,
                        projectId: project.id,
                      }),
                    )
                  }
                >
                  <Unlink aria-hidden="true" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {docs.canLink && docs.available.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <CatalogCombobox
            id="ticket-doc-project"
            options={docs.available}
            value={projectId}
            onChange={setProjectId}
            placeholder="Proyecto de documentación del cliente"
            className="min-w-64 flex-1"
            inputProps={{
              "aria-label": "Proyecto de documentación para enlazar",
            }}
          />
          <Button
            variant="outline"
            disabled={!projectId || isPending}
            onClick={link}
          >
            <Link2 aria-hidden="true" />
            Enlazar proyecto
          </Button>
        </div>
      )}
      {docs.canLink &&
        docs.available.length === 0 &&
        docs.linked.length === 0 && (
          <p className="text-sm text-muted-foreground">
            El cliente aún no tiene proyectos de documentación.{" "}
            <Link
              href="/documentacion"
              className="text-primary underline-offset-4 hover:underline"
            >
              Crea uno en Documentación
            </Link>
            .
          </p>
        )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </section>
  );
}
