// src/features/assets/schemas/accessory-move-schema.ts
// Ingreso, entrega o devolución de un accesorio por cantidad (AGENTS.md §2.12). El mismo zod valida el diálogo
// y la action.
import { z } from "zod";

export const accessoryMoveSchema = z
  .object({
    kind: z.enum(["ALTA", "ASIGNACION", "DEVOLUCION"]),
    categoryId: z.uuid("Elige el accesorio."),
    quantity: z
      .number("Escribe la cantidad.")
      .int("La cantidad va en unidades enteras.")
      .positive("La cantidad debe ser mayor a 0.")
      .max(10_000, "La cantidad es muy grande; revisa el número."),
    warehouseId: z.uuid("Elige el almacén."),
    personId: z.string().min(1).nullable(),
    reason: z
      .string()
      .trim()
      .max(300, "Usa hasta 300 caracteres.")
      .transform((v) => (v === "" ? null : v)),
  })
  .refine((v) => v.kind === "ALTA" || v.personId !== null, {
    message: "Elige a la persona.",
    path: ["personId"],
  });

export type AccessoryMoveInput = z.input<typeof accessoryMoveSchema>;
