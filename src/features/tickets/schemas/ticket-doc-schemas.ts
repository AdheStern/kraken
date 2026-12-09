// src/features/tickets/schemas/ticket-doc-schemas.ts
// Entradas del enlace de un ticket con la documentación y de la lección escrita desde él (AGENTS.md §2.10).
import { z } from "zod";
import { createDocLessonSchema } from "@/features/documentation/schemas/doc-lesson-schemas";

export const ticketDocLinkSchema = z.object({
  ticketId: z.uuid(),
  projectId: z.uuid(),
});

export const createTicketLessonSchema = createDocLessonSchema.extend({
  ticketId: z.uuid(),
});

export type TicketDocLinkInput = z.infer<typeof ticketDocLinkSchema>;
export type CreateTicketLessonInput = z.input<typeof createTicketLessonSchema>;
