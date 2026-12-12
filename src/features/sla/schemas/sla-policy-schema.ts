// src/features/sla/schemas/sla-policy-schema.ts
// Entrada de una política de SLA: horas de primera respuesta y de resolución por modalidad y prioridad, general o
// de un cliente; el mismo zod valida la fila de la grilla y la action (AGENTS.md §2.7).
import { z } from "zod";

const hours = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Escribe las horas como 4 o 0.5.");

export const slaPolicySchema = z.object({
  // Vacío = la política general; con un cliente, la propia de esa empresa (decisión 2026-12-12).
  customerId: z.uuid().nullable().default(null),
  modality: z.enum(["H8X5", "H24X7"]),
  priority: z.enum(["BAJA", "MEDIA", "ALTA", "CRITICA"]),
  firstResponseHours: hours,
  resolutionHours: hours,
  isActive: z.boolean(),
});

export type SlaPolicyInput = z.input<typeof slaPolicySchema>;
