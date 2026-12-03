// src/features/assets/schemas/transfer-disposal-schemas.ts
// Traspasos entre almacenes de activos y bajas (AGENTS.md §2.12). El mismo zod valida los diálogos y las actions.
import { z } from "zod";

export const sendAssetTransferSchema = z.object({
  originId: z.uuid("Elige el almacén de origen."),
  destinationId: z.uuid("Elige el almacén de destino."),
  assetIds: z.array(z.uuid()).max(200),
  componentIds: z.array(z.uuid()).max(200),
  notes: z
    .string()
    .trim()
    .max(300, "Usa hasta 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export const requestAssetDisposalSchema = z.object({
  assetId: z.uuid(),
  reason: z
    .string()
    .trim()
    .min(5, "Cuenta por qué se da de baja.")
    .max(300, "Usa hasta 300 caracteres."),
});

export const decideAssetDisposalSchema = z.object({
  disposalId: z.uuid(),
  approve: z.boolean(),
  comment: z
    .string()
    .trim()
    .max(300, "Usa hasta 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export type SendAssetTransferInput = z.input<typeof sendAssetTransferSchema>;
export type RequestAssetDisposalInput = z.input<
  typeof requestAssetDisposalSchema
>;
export type DecideAssetDisposalInput = z.input<
  typeof decideAssetDisposalSchema
>;
