// src/features/admin/actions/set-customer-internal.ts
// Marca o desmarca a un cliente como la propia DIMA para sus tickets internos (decisión 2026-12-12): a lo sumo uno y
// nunca uno con cuenta del portal. Solo el administrador del sistema; se audita.
"use server";

import { z } from "zod";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { canMarkInternalCustomer } from "@/server/authz/admin-permissions";
import { runInTransaction } from "@/server/db";
import { guardCustomers } from "../customer-guard";

const schema = z.object({ id: z.uuid(), isInternal: z.boolean() });

export async function setCustomerInternal(
  input: z.input<typeof schema>,
): Promise<ActionResult<null>> {
  const { user, denied } = await guardCustomers(
    canMarkInternalCustomer,
    "marcar el cliente interno",
  );
  if (denied) return denied;
  const parsed = schema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { id, isInternal } = parsed.data;
  try {
    return await runInTransaction(async (tx) => {
      if (isInternal) {
        const other = await tx.customer.findFirst({
          where: { isInternal: true, id: { not: id } },
          select: { name: true },
        });
        if (other)
          return actionError(
            "CONFLICT",
            `«${other.name}» ya es el cliente interno. Desmárcalo antes de marcar otro.`,
          );
        // REGLA: el cliente interno no tiene cuenta del portal (decisión 2026-12-12).
        if ((await tx.userProfile.count({ where: { customerId: id } })) > 0)
          return actionError(
            "CONFLICT",
            "Este cliente tiene cuenta del portal; el cliente interno no puede tenerla.",
          );
      }
      await tx.customer.update({ where: { id }, data: { isInternal } });
      await recordAudit(tx, {
        actorId: user.id,
        entity: "core.cliente",
        entityId: id,
        action: isInternal ? "MARCAR_INTERNO" : "DESMARCAR_INTERNO",
        before: { isInternal: !isInternal },
        after: { isInternal },
      });
      return actionOk(null);
    });
  } catch (error) {
    return toActionError(error, "setCustomerInternal");
  }
}
