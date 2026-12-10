// src/features/tickets/components/docs/ticket-related-lessons.tsx
// Lecciones aprendidas de otros trabajos parecidas a este ticket, para leerlas antes de empezar (AGENTS.md §2.10;
// decisión 2026-12-10).
"use client";

import { BookOpen } from "lucide-react";
import Link from "next/link";
import { DocLessonDialog } from "@/features/documentation/components/lessons/doc-lesson-dialog";
import { LessonTicket } from "@/features/documentation/components/lessons/doc-lesson-list";
import type { TicketLessonView } from "../../queries/get-ticket-docs";

type Props = { lessons: TicketLessonView[] };

export function TicketRelatedLessons({ lessons }: Props) {
  return (
    <section className="grid gap-2" aria-labelledby="ticket-related-lessons">
      <h3
        id="ticket-related-lessons"
        className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
      >
        Lecciones relacionadas
      </h3>
      {lessons.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No hay lecciones parecidas a este ticket. Cuando se resuelva, escribe
          la suya para quien atienda el próximo caso.
        </p>
      ) : (
        <ul className="kr-solid divide-y divide-border/60 rounded-xl">
          {lessons.map((lesson) => (
            <li
              key={lesson.id}
              className="flex items-center gap-3 px-4 py-2.5 text-sm"
            >
              <BookOpen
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
                  <Link
                    href={`/documentacion/${lesson.projectId}?fase=${lesson.phaseId}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {lesson.projectName} · {lesson.phaseName}
                  </Link>
                  {lesson.ticket && <LessonTicket ticket={lesson.ticket} />}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
