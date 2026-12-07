// src/features/sales-control/schemas/cv-header-schema.ts
// Cabecera editable de una versión en BORRADOR (AGENTS.md §2.1): personas, clasificación, cliente
// final con su contacto de soporte y licencias, orden del cliente, notas y tipos de cambio.
import { z } from "zod";
import { fxRateField, optionalDate, optionalId, optionalText } from "./fields";

export const cvHeaderSchema = z.object({
  versionId: z.uuid(),
  title: z
    .string()
    .trim()
    .min(3, "Escribe un título de al menos 3 caracteres.")
    .max(160, "Máximo 160 caracteres."),
  issuedOn: z.iso.date("Elige la fecha del CV."),
  sellerIds: z.array(z.string().min(1)).min(1, "Elige al menos un vendedor."),
  presalesIds: z.array(z.string().min(1)),
  postsalesIds: z.array(z.string().min(1)),
  mainTechnologyId: optionalId,
  serviceTypeId: optionalId,
  isNewTechnology: z.boolean(),
  contactName: optionalText(120),
  contactEmail: z.union([z.email("Escribe un correo válido."), z.literal("")]),
  contactPhone: optionalText(40),
  contactAddress: optionalText(300),
  endCustomerId: optionalId,
  // REGLA: enlazado, el contacto de soporte y licencias es el del cliente (decisión 2026-11-16).
  endContactLinked: z.boolean(),
  endContactName: optionalText(120),
  endContactEmail: z.union([
    z.email("Escribe un correo válido."),
    z.literal(""),
  ]),
  endContactPhone: optionalText(40),
  endContactAddress: optionalText(300),
  customerPoNumber: optionalText(60),
  customerPoDate: optionalDate,
  paymentTerms: optionalText(160),
  // POR QUÉ: solo informa; no toca montos, TC ni retenciones (decisión 2026-11-19).
  isForeignPayment: z.boolean(),
  deliveryOn: optionalDate,
  notes: optionalText(2000),
  costFxRate: fxRateField,
  saleFxRate: fxRateField,
});

export type CvHeaderInput = z.infer<typeof cvHeaderSchema>;

// Contacto del cliente y, si la cadena está rota, el de soporte y licencias (null = enlazado).
export function toHeaderContacts(data: CvHeaderInput) {
  return {
    contact: {
      name: data.contactName,
      email: data.contactEmail,
      phone: data.contactPhone,
      address: data.contactAddress,
    },
    endContact: data.endContactLinked
      ? null
      : {
          name: data.endContactName,
          email: data.endContactEmail,
          phone: data.endContactPhone,
          address: data.endContactAddress,
        },
  };
}
