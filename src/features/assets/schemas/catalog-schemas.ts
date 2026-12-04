// src/features/assets/schemas/catalog-schemas.ts
// Catálogos del inventario de activos (AGENTS.md §2.12): almacenes, tipos de equipo con sus ranuras y tipos de
// pieza. El mismo zod valida los formularios y las actions.
import { z } from "zod";

const name = z
  .string()
  .trim()
  .min(2, "Escribe el nombre.")
  .max(80, "Usa hasta 80 caracteres.");

const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9-]{2,20}$/,
    "El código lleva de 2 a 20 letras, números o guiones.",
  );

export const assetWarehouseSchema = z.object({
  id: z.uuid().nullable(),
  code,
  name,
  kind: z.enum(["GENERAL", "REPARACION"]),
  cityId: z.uuid().nullable(),
});

export const assetWarehouseActiveSchema = z.object({
  id: z.uuid(),
  isActive: z.boolean(),
});

export const assetCategorySchema = z.object({
  id: z.uuid().nullable(),
  name,
  tracking: z.enum(["UNIDAD", "CANTIDAD"]),
  hasItProfile: z.boolean(),
  hasCapacity: z.boolean(),
  isActive: z.boolean(),
  slots: z
    .array(
      z.object({
        componentTypeId: z.uuid(),
        maxCount: z.number().int().min(1, "Al menos 1.").max(16, "Hasta 16."),
      }),
    )
    .max(12),
});

export const componentTypeSchema = z.object({
  id: z.uuid().nullable(),
  code,
  name,
  hasCapacity: z.boolean(),
});

export type AssetWarehouseInput = z.input<typeof assetWarehouseSchema>;
export type AssetCategoryInput = z.input<typeof assetCategorySchema>;
export type ComponentTypeInput = z.input<typeof componentTypeSchema>;
