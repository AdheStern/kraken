// src/features/assets/schemas/assignment-schemas.ts
// Entregar, devolver y confirmar la recepción de un equipo (AGENTS.md §2.12). El mismo zod valida el
// diálogo y la action.
import { z } from "zod";

const reason = z.string().trim().max(300, "Usa hasta 300 caracteres.");

export const assignAssetSchema = z.object({
  assetId: z.uuid(),
  custodianId: z.string().min(1, "Elige a quién se entrega."),
  reason: reason.transform((v) => (v === "" ? null : v)),
});

export const returnAssetSchema = z.object({
  assetId: z.uuid(),
  warehouseId: z.uuid("Elige el almacén al que vuelve."),
  reason: reason.min(3, "Escribe el motivo de la devolución."),
});

export const confirmAssetReceiptSchema = z.object({ assetId: z.uuid() });

export type AssignAssetInput = z.input<typeof assignAssetSchema>;
export type ReturnAssetInput = z.input<typeof returnAssetSchema>;
export type ConfirmAssetReceiptInput = z.input<
  typeof confirmAssetReceiptSchema
>;
