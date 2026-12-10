// src/features/tickets/components/docs/ticket-docs-panel.tsx
// Pestaña Documentación del ticket: sus proyectos de documentación, las lecciones aprendidas escritas desde él y
// las relacionadas de otros trabajos (AGENTS.md §2.10; decisiones 2026-12-09 y 2026-12-10).
"use client";

import { Lightbulb } from "lucide-react";
import { DocLessonDialog } from "@/features/documentation/components/lessons/doc-lesson-dialog";
import type { TicketDocs } from "../../queries/get-ticket-docs";
import { TicketDocProjects } from "./ticket-doc-projects";
import { TicketLessonDialog } from "./ticket-lesson-dialog";
import { TicketRelatedLessons } from "./ticket-related-lessons";

type Props = { ticketId: string; docs: TicketDocs };

export function TicketDocsPanel({ ticketId, docs }: Props) {
  const canWrite =
    docs.canWriteLesson && docs.filesEnabled && docs.linked.length > 0;
  const hint = lessonHint(docs, canWrite);
  return (
    <div className="flex flex-col gap-6">
      <TicketDocProjects ticketId={ticketId} docs={docs} />
      <section className="grid gap-2" aria-labelledby="ticket-lessons">
        <h3
          id="ticket-lessons"
          className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
        >
          Lecciones de este ticket
        </h3>
        {docs.lessons.length > 0 && (
          <ul className="kr-solid divide-y divide-border/60 rounded-xl">
            {docs.lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="flex items-center gap-3 px-4 py-2.5 text-sm"
              >
                <Lightbulb
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <DocLessonDialog
                    mode="edit"
                    lesson={lesson}
                    readOnly={!lesson.isPhaseActive}
                    trigger={
                      <button
                        type="button"
                        className="block max-w-full truncate text-left font-medium underline-offset-4 hover:underline"
                      />
                    }
                    triggerLabel={lesson.title}
                  />
                  <span className="text-xs text-muted-foreground">
                    {lesson.projectName} · {lesson.phaseName} · {lesson.author}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        {canWrite && <TicketLessonDialog ticketId={ticketId} docs={docs} />}
      </section>
      <TicketRelatedLessons lessons={docs.related} />
    </div>
  );
}

// POR QUÉ: el estado vacío dice qué falta para poder escribir la lección (AGENTS.md §5).
function lessonHint(docs: TicketDocs, canWrite: boolean): string | null {
  const none =
    docs.lessons.length === 0
      ? "Aún no hay lecciones escritas desde este ticket."
      : null;
  if (canWrite) return none;
  if (!docs.canWriteLesson)
    return docs.canLink
      ? "La lección se escribe con el ticket resuelto o cerrado, cuando ya se sabe qué se aprendió."
      : none;
  if (!docs.filesEnabled)
    return "Los documentos no están configurados. Pide al administrador que conecte SharePoint.";
  return "Enlaza un proyecto de documentación para escribir la lección en una de sus fases.";
}
