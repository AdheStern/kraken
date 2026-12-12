// src/features/sla/schemas/sla-breach-cause-schema.ts
// Motivo del incumplimiento de un SLA: el mismo zod para el diálogo y la action (AGENTS.md §2.7, §9 DRY).
import { z } from "zod";

export const slaBreachCauseSchema = z
  .object({
    ticketId: z.uuid(),
    kind: z.enum(["PRIMERA_RESPUESTA", "RESOLUCION"]),
    cause: z
      .enum([
        "FALTA_PERSONAL",
        "ESPERA_REPUESTO",
        "DEPENDE_FABRICANTE",
        "DEMORA_CLIENTE",
        "MAL_PRIORIZADO",
        "ESCALAMIENTO_TARDIO",
        "COMPLEJIDAD",
        "OTRA",
      ])
      .nullable(),
    note: z
      .string()
      .trim()
      .max(500, "La nota admite hasta 500 caracteres.")
      .transform((v) => v || null)
      .nullable(),
  })
  .refine((v) => v.cause !== "OTRA" || v.note, {
    message: "Con «Otra», escribe el motivo.",
    path: ["note"],
  });

export type SlaBreachCauseInput = z.input<typeof slaBreachCauseSchema>;
