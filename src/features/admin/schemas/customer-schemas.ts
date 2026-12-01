// src/features/admin/schemas/customer-schemas.ts
// Entradas del catálogo de clientes y sus contactos; el mismo zod valida el formulario y la action.
// Los datos del cliente se copian en cada versión de CV al guardarla (snapshot, AGENTS.md §2.1).
import { z } from "zod";
import { contactPointsSchema, primaryValue } from "./contact-points-schema";
import { vendorIdsSchema } from "./vendor-ids-schema";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null);

// TRAMPA: las columnas de un solo valor siguen con la principal de cada lista hasta que se borren (decisión
// 2026-12-01); el resto de Kraken todavía las lee.
export function withPrimaryColumns<
  T extends {
    emails: Parameters<typeof primaryValue>[0];
    phones: Parameters<typeof primaryValue>[0];
  },
>(value: T) {
  return {
    ...value,
    email: primaryValue(value.emails),
    phone: primaryValue(value.phones),
  };
}

export const customerSchema = z
  .object({
    id: z.uuid().nullable(),
    name: z.string().trim().min(2, "Escribe la razón social.").max(160),
    taxId: text(30),
    acronym: text(20).optional(),
    // Listas de correos y teléfonos (decisión 2026-12-01).
    emails: contactPointsSchema("EMAIL"),
    phones: contactPointsSchema("PHONE"),
    address: text(200),
    country: text(80),
    // IDs del cliente por fabricante (decisión 2026-11-30).
    vendorIds: vendorIdsSchema.optional(),
    notes: text(4000).optional(),
    industryId: z.uuid().nullable(),
    // Grupo empresarial (decisión 2026-11-16); opcional.
    groupId: z.uuid().nullable().optional(),
    companyType: z
      .enum([
        "PUBLICA",
        "PRIVADA",
        "MIXTA",
        "ONG",
        "ORGANISMO_INTERNACIONAL",
        "OTRA",
      ])
      .nullable(),
    municipalityId: z.uuid().nullable(),
  })
  .transform(withPrimaryColumns);

export type CustomerInput = z.input<typeof customerSchema>;

// TRAMPA: sin refinamientos, para que la transferencia pueda omitir y extender campos (zod no lo permite con ellos).
export const customerContactFields = z.object({
  id: z.uuid().nullable(),
  // Empresa del puesto: un cliente o un proveedor (decisión 2026-11-30).
  customerId: z.uuid().nullable().optional(),
  supplierId: z.uuid().nullable().optional(),
  // Persona ya registrada a la que se le agrega este puesto (aviso de duplicados); sin ella se crea una nueva.
  personId: z.uuid().nullable().optional(),
  name: z.string().trim().min(2, "Escribe el nombre del contacto.").max(120),
  position: text(80),
  // Correos y teléfonos corporativos del puesto (decisión 2026-12-01).
  emails: contactPointsSchema("EMAIL"),
  phones: contactPointsSchema("PHONE"),
  municipalityId: z.uuid().nullable().optional(),
  branchId: z.uuid().nullable().optional(),
  areaIds: z.array(z.uuid()).max(20).optional(),
  userIds: z.array(z.string().min(1)).max(20).optional(),
  // Al editar: otros puestos activos de la misma persona que reciben su correo y teléfono (decisión 2026-11-16).
  syncContactIds: z.array(z.uuid()).max(30).optional(),
});

// REGLA: exactamente una empresa y sucursal solo de un cliente (CHECK de core.cliente_contacto, decisión 2026-11-30).
export function checkContactCompany(
  value: {
    customerId?: string | null;
    supplierId?: string | null;
    branchId?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (!value.customerId === !value.supplierId)
    ctx.addIssue({
      code: "custom",
      message: "Elige el cliente o el proveedor.",
    });
  else if (value.supplierId && value.branchId)
    ctx.addIssue({
      code: "custom",
      message: "Un contacto de proveedor no tiene sucursal.",
    });
}

export const customerContactSchema = customerContactFields
  .superRefine(checkContactCompany)
  .transform(withPrimaryColumns);

export type CustomerContactInput = z.input<typeof customerContactSchema>;
