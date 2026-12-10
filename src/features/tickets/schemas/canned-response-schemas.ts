// src/features/tickets/schemas/canned-response-schemas.ts
// Entrada de las respuestas predefinidas (AGENTS.md §2.6): el mismo zod en el formulario de Administración y la action.
import { z } from "zod";
import {
  CANNED_RESPONSE_VARIABLES,
  findUnknownVariables,
} from "@/domain/tickets/fill-canned-response";

export const MAX_CANNED_RESPONSE_BODY = 4000;

const VARIABLE_LIST = CANNED_RESPONSE_VARIABLES.map((v) => `{{${v}}}`).join(
  ", ",
);

export const cannedResponseSchema = z.object({
  id: z.uuid().nullable(),
  areaId: z.uuid("Elige el área."),
  name: z
    .string()
    .trim()
    .min(3, "Escribe el nombre de la respuesta (mínimo 3 caracteres).")
    .max(80, "El nombre admite hasta 80 caracteres."),
  // POR QUÉ: se rechaza una variable desconocida al guardar, para que no llegue sin reemplazar a un comentario.
  body: z
    .string()
    .trim()
    .min(1, "Escribe el texto de la respuesta.")
    .max(
      MAX_CANNED_RESPONSE_BODY,
      `El texto admite hasta ${MAX_CANNED_RESPONSE_BODY} caracteres.`,
    )
    .refine((body) => findUnknownVariables(body).length === 0, {
      error: (issue) =>
        `Variable desconocida: ${findUnknownVariables(String(issue.input))
          .map((v) => `{{${v}}}`)
          .join(", ")}. Usa solo ${VARIABLE_LIST}.`,
    }),
  isPublic: z.boolean(),
});

export const cannedResponseActiveSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
});

export type CannedResponseInput = z.infer<typeof cannedResponseSchema>;
export type CannedResponseActiveInput = z.infer<
  typeof cannedResponseActiveSchema
>;
