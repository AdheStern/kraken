// src/features/assets/schemas/workshop-schema.ts
// Operación de taller: motivo y los movimientos de piezas (AGENTS.md §2.12). El mismo zod valida la mesa de
// taller y la action; las ranuras y el lugar real de cada pieza los revalida el servidor.
import { z } from "zod";

const place = z.object({
  kind: z.enum(["WAREHOUSE", "ASSET"]),
  id: z.uuid(),
});

export const workshopOperationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Escribe el motivo del cambio de piezas.")
    .max(300, "Usa hasta 300 caracteres."),
  moves: z
    .array(z.object({ componentId: z.uuid(), from: place, to: place }))
    .min(1, "Mueve al menos una pieza.")
    .max(40, "Una operación lleva hasta 40 piezas."),
});

export type WorkshopOperationInput = z.input<typeof workshopOperationSchema>;
