// src/features/sales-control/schemas/line-marks-schema.ts
// Color de fila (ítems y notas) y seriales de las líneas, que se cambian en cualquier estado del CV salvo ANULADA
// (AGENTS.md §2.3, decisión 2026-12-02). Mismos límites que el borrador.
import { z } from "zod";
import { cvLineDraftSchema } from "./cv-lines-schema";

const lineMarksSchema = cvLineDraftSchema
  .pick({ color: true, serials: true })
  .extend({ id: z.uuid() });

export const updateCvLineMarksSchema = z.object({
  versionId: z.uuid(),
  lines: z.array(lineMarksSchema).max(1000),
});

export type UpdateCvLineMarksInput = z.input<typeof updateCvLineMarksSchema>;
