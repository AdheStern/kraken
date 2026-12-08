// src/features/admin/actions/remove-customer-two-factor-device.ts
// El administrador del sistema quita un dispositivo del segundo factor de la cuenta de un cliente; si era el
// último, el segundo factor se restablece y la cuenta lo registra al entrar (AGENTS.md §2.11, ADR-05).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { runInTransaction } from "@/server/db";
import { removeDevice } from "@/server/security/second-factor/device-codes";
import { guardAdmin } from "../admin-guard";
import {
  type RemoveCustomerDeviceInput,
  removeCustomerDeviceSchema,
} from "../schemas/customer-account-schemas";

export async function removeCustomerTwoFactorDevice(
  input: RemoveCustomerDeviceInput,
): Promise<ActionResult<null>> {
  const { user, denied } = await guardAdmin("system", "usuarios");
  if (denied) return denied;
  const parsed = removeCustomerDeviceSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const { userId, deviceId } = parsed.data;
  try {
    return await runInTransaction(async (tx) => {
      // REGLA: aquí solo se tocan cuentas del portal; la de emergencia se restablece en el servidor (ADR-05).
      const isCustomer = await tx.userRole.count({
        where: { userId, role: { code: "CLIENTE" } },
      });
      if (!isCustomer)
        return actionError("NOT_FOUND", "La cuenta no es de un cliente.");
      const result = await removeDevice(tx, {
        userId,
        deviceId,
        allowLast: true,
      });
      if (result !== "OK")
        return actionError("NOT_FOUND", "Ese dispositivo ya no está.");
      await recordAudit(tx, {
        actorId: user.id,
        entity: "auth.user",
        entityId: userId,
        action: "QUITAR_DISPOSITIVO",
        after: { deviceId },
      });
      return actionOk(null);
    });
  } catch (error) {
    return toActionError(error, "removeCustomerTwoFactorDevice");
  }
}
