// src/features/sales-control/schemas/billing-schema.ts
// N° de factura y cobro de las líneas, que llevan Administración y el GG en cualquier estado del CV salvo ANULADA
// (AGENTS.md §2.3, decisión 2026-12-02). Mismos límites que el borrador.
import { z } from "zod";
import { cvLineDraftSchema } from "./cv-lines-schema";

const lineBillingSchema = cvLineDraftSchema
  .pick({ invoiceNumber: true, collected: true })
  .extend({ id: z.uuid() })
  .transform((line) => ({
    id: line.id,
    invoiceNumber: line.invoiceNumber || null,
    collected: line.collected,
  }));

export const updateCvBillingSchema = z.object({
  versionId: z.uuid(),
  lines: z.array(lineBillingSchema).max(1000),
});

export type UpdateCvBillingInput = z.input<typeof updateCvBillingSchema>;
