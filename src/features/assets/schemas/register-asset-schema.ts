// src/features/assets/schemas/register-asset-schema.ts
// Alta de un activo con etiqueta, su ficha de TI y sus piezas (AGENTS.md §2.12). El mismo schema valida el
// formulario y la action.
import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa hasta ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalId = z
  .uuid("Elige una opción de la lista.")
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const optionalDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Usa una fecha válida.")
  .nullable()
  .optional()
  .transform((v) => v ?? null);

const capacityGb = z
  .number("Escribe la capacidad en GB.")
  .int("La capacidad va en GB enteros.")
  .positive("La capacidad debe ser mayor a 0.")
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const componentDraftSchema = z.object({
  componentTypeId: z.uuid("Elige el tipo de pieza."),
  brandId: optionalId,
  model: optionalText(80),
  capacityGb,
  serial: optionalText(80),
});

export const itProfileSchema = z.object({
  hostname: optionalText(63),
  operatingSystem: optionalText(60),
  osVersion: optionalText(40),
  isDomainJoined: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  domain: optionalText(120),
  isDiskEncrypted: z
    .boolean()
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  antivirus: optionalText(60),
  notes: optionalText(500),
});

export const registerAssetSchema = z.object({
  categoryId: z.uuid("Elige la categoría."),
  cityId: z.uuid("Elige la ciudad del almacén."),
  brandId: optionalId,
  model: optionalText(80),
  serial: optionalText(80),
  capacityGb,
  purchasedOn: optionalDate,
  warrantyUntil: optionalDate,
  itProfile: itProfileSchema.optional(),
  components: z
    .array(componentDraftSchema)
    .max(20, "Un equipo lleva hasta 20 piezas.")
    .default([]),
});

export type RegisterAssetInput = z.input<typeof registerAssetSchema>;
export type RegisterAssetData = z.output<typeof registerAssetSchema>;
