// src/features/assets/schemas/asset-intake-schema.ts
// Ingreso de varios activos iguales (AGENTS.md §2.12, decisión 2026-12-28): lotes con los datos comunes y un serial
// por equipo. El mismo schema valida la pantalla y la action.
import { z } from "zod";
import { registerAssetSchema } from "./register-asset-schema";

// POR QUÉ: el ingreso entero es una transacción; con más equipos conviene partirlo en varios.
export const MAX_INTAKE_ASSETS = 50;

const lotSchema = registerAssetSchema
  .pick({
    categoryId: true,
    brandId: true,
    model: true,
    capacityGb: true,
    purchasedOn: true,
    warrantyUntil: true,
  })
  .extend({
    serials: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(80, "Un serial tiene hasta 80 caracteres."),
      )
      .min(1, "Escanea al menos un serial en cada tipo de equipo."),
  });

export const assetIntakeSchema = z
  .object({
    cityId: z.uuid("Elige la ciudad del almacén."),
    lots: z.array(lotSchema).min(1, "Agrega al menos un equipo."),
  })
  .superRefine(({ lots }, ctx) => {
    const serials = lots.flatMap((lot) => lot.serials);
    if (serials.length > MAX_INTAKE_ASSETS)
      ctx.addIssue({
        code: "custom",
        message: `Registra hasta ${MAX_INTAKE_ASSETS} equipos por ingreso; parte el resto en otro.`,
      });
    if (new Set(serials.map((s) => s.toUpperCase())).size < serials.length)
      ctx.addIssue({
        code: "custom",
        message: "Hay un serial repetido en el ingreso.",
      });
  });

export type AssetIntakeInput = z.input<typeof assetIntakeSchema>;
export type AssetIntakeData = z.output<typeof assetIntakeSchema>;
