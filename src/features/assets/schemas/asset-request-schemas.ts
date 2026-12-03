// src/features/assets/schemas/asset-request-schemas.ts
// Pedir, decidir, retirar y atender una solicitud de activo (AGENTS.md §2.12). El mismo zod valida los diálogos
// y las actions.
import { z } from "zod";

const text = (min: number, message: string) =>
  z.string().trim().min(min, message).max(300, "Usa hasta 300 caracteres.");

export const createAssetRequestSchema = z
  .object({
    kind: z.enum(["NUEVO", "REEMPLAZO", "DEVOLUCION"]),
    beneficiaryId: z.string().min(1, "Elige para quién es."),
    categoryId: z.uuid().nullable(),
    assetId: z.uuid().nullable(),
    reason: text(5, "Cuenta en pocas palabras para qué lo necesitas."),
  })
  .refine((v) => v.kind !== "NUEVO" || v.categoryId !== null, {
    message: "Elige qué tipo de equipo necesitas.",
    path: ["categoryId"],
  })
  .refine((v) => v.kind === "NUEVO" || v.assetId !== null, {
    message: "Elige el equipo.",
    path: ["assetId"],
  });

export const decideAssetRequestSchema = z.object({
  requestId: z.uuid(),
  approve: z.boolean(),
  comment: z
    .string()
    .trim()
    .max(300, "Usa hasta 300 caracteres.")
    .transform((v) => (v === "" ? null : v)),
});

export const fulfillAssetRequestSchema = z.object({
  requestId: z.uuid(),
  assetId: z.uuid().nullable(),
  warehouseId: z.uuid().nullable(),
});

export const withdrawAssetRequestSchema = z.object({ requestId: z.uuid() });

export type CreateAssetRequestInput = z.input<typeof createAssetRequestSchema>;
export type DecideAssetRequestInput = z.input<typeof decideAssetRequestSchema>;
export type FulfillAssetRequestInput = z.input<
  typeof fulfillAssetRequestSchema
>;
