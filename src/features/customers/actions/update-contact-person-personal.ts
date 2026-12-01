// src/features/customers/actions/update-contact-person-personal.ts
// Correos y teléfonos personales de una persona de contacto, en listas (decisión 2026-12-01). Los ven y editan solo
// quienes gestionan el catálogo comercial, como hasta ahora; acompañan a la persona en todos sus puestos.
"use server";

import { z } from "zod";
import { guardCustomers } from "@/features/admin/customer-guard";
import { contactPointsSchema } from "@/features/admin/schemas/contact-points-schema";
import { withPrimaryColumns } from "@/features/admin/schemas/customer-schemas";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageCommercialCatalogs } from "@/server/authz/admin-permissions";
import { runInTransaction } from "@/server/db";

const schema = z
  .object({
    personId: z.uuid(),
    emails: contactPointsSchema("EMAIL"),
    phones: contactPointsSchema("PHONE"),
  })
  .transform(withPrimaryColumns);

export async function updateContactPersonPersonal(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ id: string }>> {
  const { user, denied } = await guardCustomers(
    canManageCommercialCatalogs,
    "editar los datos personales de un contacto",
  );
  if (denied) return denied;
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { personId, emails, phones, email, phone } = parsed.data;
  try {
    await runInTransaction(async (tx) => {
      const before = await tx.contactPerson.findUniqueOrThrow({
        where: { id: personId },
      });
      // TRAMPA: las columnas de un valor siguen con la principal hasta que se borren (decisión 2026-12-01).
      const after = await tx.contactPerson.update({
        where: { id: personId },
        data: {
          personalEmails: emails,
          personalPhones: phones,
          personalEmail: email,
          personalPhone: phone,
        },
      });
      await recordAudit(tx, {
        actorId: user.id,
        entity: "core.persona_contacto",
        entityId: personId,
        action: "EDITAR",
        before,
        after,
      });
    });
    return actionOk({ id: personId });
  } catch (error) {
    return toActionError(error, "updateContactPersonPersonal");
  }
}
