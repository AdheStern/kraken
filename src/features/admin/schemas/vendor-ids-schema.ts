// src/features/admin/schemas/vendor-ids-schema.ts
// IDs que cada fabricante (tecnología del catálogo) le da a un cliente: Smart Account de Cisco, tenant de Microsoft…
// (decisión 2026-11-30). Valida el formulario, la action y lo que se lee de core.cliente.ids_fabricante.
import { z } from "zod";

export const MAX_VENDOR_IDS = 30;

export const vendorIdSchema = z.object({
  // POR QUÉ: null solo para el tenant migrado cuando no existía la tecnología MICROSOFT; se elige al editar.
  technologyId: z.uuid().nullable(),
  label: z
    .string()
    .trim()
    .max(40, "La etiqueta admite hasta 40 caracteres.")
    .transform((value) => value || null)
    .nullable(),
  value: z.string().trim().max(200, "El ID admite hasta 200 caracteres."),
});

// Las filas sin ID se descartan: son las que se agregaron y quedaron vacías.
export const vendorIdsSchema = z
  .array(vendorIdSchema)
  .transform((rows) => rows.filter((row) => row.value !== ""))
  .refine((rows) => rows.length <= MAX_VENDOR_IDS, {
    message: `Registra hasta ${MAX_VENDOR_IDS} IDs por cliente.`,
  })
  .refine((rows) => new Set(rows.map(rowKey)).size === rows.length, {
    message: "Hay un ID repetido para la misma tecnología.",
  });

export type VendorIdInput = z.input<typeof vendorIdSchema>;
export type VendorId = z.output<typeof vendorIdSchema>;

// TRAMPA: un JSON que no cumple (editado a mano en la base) no rompe la ficha; se muestra vacío.
export function parseStoredVendorIds(json: unknown): VendorId[] {
  const parsed = vendorIdsSchema.safeParse(json);
  return parsed.success ? parsed.data : [];
}

function rowKey(row: VendorId) {
  return `${row.technologyId}|${(row.label ?? "").toLowerCase()}|${row.value.toLowerCase()}`;
}
