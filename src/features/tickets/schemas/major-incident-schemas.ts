// src/features/tickets/schemas/major-incident-schemas.ts
// Entradas del incidente mayor (AGENTS.md §2.6, decisión 2026-12-10); el mismo zod valida el formulario y la action.
import { z } from "zod";

export const MAX_INCIDENT_CUSTOMERS = 50;

const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Escribe ${label}.`)
    .max(max, `Admite hasta ${max} caracteres.`);

export const majorIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Escribe un título (mínimo 3 caracteres).")
    .max(160, "El título admite hasta 160 caracteres."),
  publicDescription: text("lo que verán los clientes", 4000),
  internalNotes: z
    .string()
    .trim()
    .max(4000, "Las notas admiten hasta 4000 caracteres.")
    .nullable()
    .transform((notes) => notes || null),
  technologyId: z.uuid().nullable(),
  areaIds: z.array(z.uuid()).min(1, "Elige al menos un área."),
  priority: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]),
});

export const updateMajorIncidentSchema = majorIncidentSchema.extend({
  incidentId: z.uuid(),
});

export const incidentTicketLinkSchema = z.object({
  incidentId: z.uuid(),
  ticketId: z.uuid("Elige un ticket."),
});

export const createIncidentTicketsSchema = z.object({
  incidentId: z.uuid(),
  customerIds: z
    .array(z.uuid())
    .min(1, "Elige al menos un cliente.")
    .max(
      MAX_INCIDENT_CUSTOMERS,
      `Crea hasta ${MAX_INCIDENT_CUSTOMERS} tickets por vez.`,
    ),
  cityId: z.uuid("Elige la ciudad."),
  slaModality: z.enum(["H8X5", "H24X7"]),
  ownerId: z.string().trim().min(1).nullable(),
});

export const incidentUpdateSchema = z.object({
  incidentId: z.uuid(),
  body: text("la actualización", 4000),
});

export const resolveMajorIncidentSchema = z.object({
  incidentId: z.uuid(),
  summary: text("el resumen de la resolución", 4000),
});

export type MajorIncidentInput = z.input<typeof majorIncidentSchema>;
export type UpdateMajorIncidentInput = z.input<
  typeof updateMajorIncidentSchema
>;
export type IncidentTicketLinkInput = z.infer<typeof incidentTicketLinkSchema>;
export type CreateIncidentTicketsInput = z.infer<
  typeof createIncidentTicketsSchema
>;
export type IncidentUpdateInput = z.infer<typeof incidentUpdateSchema>;
export type ResolveMajorIncidentInput = z.infer<
  typeof resolveMajorIncidentSchema
>;
export type MajorIncidentData = z.output<typeof majorIncidentSchema>;
