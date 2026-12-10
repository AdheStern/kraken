// src/features/tickets/schemas/ticket-doc-schemas.ts
// Entradas del enlace de un ticket o un proyecto de tickets con la documentación y de la lección escrita desde el
// ticket (AGENTS.md §2.10).
import { z } from "zod";
import { createDocLessonSchema } from "@/features/documentation/schemas/doc-lesson-schemas";

export const ticketDocLinkSchema = z.object({
  ticketId: z.uuid(),
  projectId: z.uuid(),
});

export const projectDocLinkSchema = z.object({
  projectId: z.uuid(),
  docProjectId: z.uuid(),
});

export const createTicketLessonSchema = createDocLessonSchema.extend({
  ticketId: z.uuid(),
});

export type TicketDocLinkInput = z.infer<typeof ticketDocLinkSchema>;
export type ProjectDocLinkInput = z.infer<typeof projectDocLinkSchema>;
export type CreateTicketLessonInput = z.input<typeof createTicketLessonSchema>;
