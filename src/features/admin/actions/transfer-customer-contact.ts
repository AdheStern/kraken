// src/features/admin/actions/transfer-customer-contact.ts
// «Transferir a otra empresa»: la persona deja su puesto (con el motivo) y los otros que se marquen si era un
// contacto compartido, y empieza uno en otro cliente o proveedor con sus datos nuevos, sin duplicar su ficha
// (decisiones 2026-11-06, 2026-11-16 y 2026-11-30).
"use server";

import { z } from "zod";
import { toBusinessDate } from "@/domain/calendar/business-date";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { canManageContacts } from "@/server/authz/contact-permissions";
import { systemClock } from "@/server/clock";
import {
  TransferError,
  transferContactPosition,
} from "@/server/customers/transfer-contact-position";
import { runInTransaction } from "@/server/db";
import { guardCustomers } from "../customer-guard";
import {
  checkContactCompany,
  customerContactFields,
  withPrimaryColumns,
} from "../schemas/customer-schemas";

const schema = customerContactFields
  .omit({ id: true, personId: true, syncContactIds: true })
  .extend({
    fromContactId: z.uuid(),
    alsoCloseIds: z.array(z.uuid()).max(30).default([]),
    reason: z.string().trim().max(200),
  })
  .superRefine(checkContactCompany)
  .transform(withPrimaryColumns);

export async function transferCustomerContact(
  input: z.input<typeof schema>,
): Promise<ActionResult<{ id: string }>> {
  const { user, denied } = await guardCustomers(
    canManageContacts,
    "transferir contactos",
  );
  if (denied) return denied;
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { fromContactId, alsoCloseIds, reason, ...to } = parsed.data;
  try {
    const opened = await runInTransaction(async (tx) => {
      const target = to.supplierId
        ? await tx.supplier.findUniqueOrThrow({
            where: { id: to.supplierId },
            select: { name: true },
          })
        : await tx.customer.findUniqueOrThrow({
            where: { id: to.customerId ?? "" },
            select: { name: true },
          });
      const { closed, alsoClosed, opened } = await transferContactPosition(tx, {
        fromContactId,
        alsoCloseIds,
        to,
        reason: reason || `Pasó a ${target.name}`,
        today: new Date(toBusinessDate(systemClock.now())),
      });
      await recordAudit(tx, {
        actorId: user.id,
        entity: "core.cliente_contacto",
        entityId: opened.id,
        action: "TRANSFERIR",
        before: alsoClosed.length > 0 ? [closed, ...alsoClosed] : closed,
        after: opened,
      });
      return opened;
    });
    return actionOk({ id: opened.id });
  } catch (error) {
    if (error instanceof TransferError)
      return actionError("INVALID_STATE", error.message);
    return toActionError(error, "transferCustomerContact");
  }
}
