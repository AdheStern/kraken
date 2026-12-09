// src/features/tickets/schemas/ticket-template-schemas.ts
// Entrada de las plantillas de ticket (AGENTS.md §2.6): el mismo zod en el formulario de Administración y la action.
import { z } from "zod";

export const MAX_TEMPLATE_SUBTASKS = 30;

export const ticketTemplateSchema = z.object({
  id: z.uuid().nullable(),
  areaId: z.uuid("Elige el área."),
  name: z
    .string()
    .trim()
    .min(3, "Escribe el nombre de la plantilla (mínimo 3 caracteres).")
    .max(80, "El nombre admite hasta 80 caracteres."),
  title: z
    .string()
    .trim()
    .min(3, "Escribe el título sugerido del ticket (mínimo 3 caracteres).")
    .max(160, "El título admite hasta 160 caracteres."),
  description: z
    .string()
    .trim()
    .max(4000, "La descripción admite hasta 4000 caracteres."),
  priority: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]),
  subtasks: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1, "Escribe el título de la subtarea o quítala.")
          .max(160, "El título de una subtarea admite hasta 160 caracteres."),
      }),
    )
    .max(
      MAX_TEMPLATE_SUBTASKS,
      `Una plantilla admite hasta ${MAX_TEMPLATE_SUBTASKS} subtareas.`,
    ),
});

export const ticketTemplateActiveSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
});

export type TicketTemplateInput = z.infer<typeof ticketTemplateSchema>;
export type TicketTemplateActiveInput = z.infer<
  typeof ticketTemplateActiveSchema
>;
