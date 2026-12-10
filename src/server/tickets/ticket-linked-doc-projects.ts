// src/server/tickets/ticket-linked-doc-projects.ts
// Proyectos de documentación enlazados a un ticket: los suyos y los que hereda de su proyecto de tickets
// (AGENTS.md §2.10; decisión 2026-12-10).
import type { Prisma } from "@/generated/prisma/client";

export function linkedToTicket(ticketId: string): Prisma.DocProjectWhereInput {
  return {
    OR: [
      { tickets: { some: { ticketId } } },
      {
        ticketProjects: {
          some: { project: { tickets: { some: { id: ticketId } } } },
        },
      },
    ],
  };
}
