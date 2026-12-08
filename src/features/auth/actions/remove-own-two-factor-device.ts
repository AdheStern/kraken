// src/features/auth/actions/remove-own-two-factor-device.ts
// La cuenta quita uno de sus dispositivos del segundo factor con su contraseña; nunca el último (AGENTS.md ADR-05).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { runInTransaction } from "@/server/db";
import { removeDevice } from "@/server/security/second-factor/device-codes";
import { getPasswordAccount } from "@/server/security/second-factor/password-account";
import {
  type RemoveOwnDeviceInput,
  removeOwnDeviceSchema,
} from "../schemas/two-factor-device-schemas";

const ERRORS = {
  NO_ENCONTRADO: ["NOT_FOUND", "Ese dispositivo ya no está registrado."],
  ULTIMO: [
    "INVALID_STATE",
    "Es tu único dispositivo. Agrega otro antes de quitarlo.",
  ],
} as const;

export async function removeOwnTwoFactorDevice(
  input: RemoveOwnDeviceInput,
): Promise<ActionResult<null>> {
  const parsed = removeOwnDeviceSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const account = await getPasswordAccount();
  if (!account)
    return actionError("UNAUTHENTICATED", "Tu sesión expiró. Vuelve a entrar.");
  if (!(await account.checkPassword(parsed.data.password)))
    return actionError("VALIDATION", "La contraseña no es correcta.");
  const { deviceId } = parsed.data;
  try {
    return await runInTransaction(async (tx) => {
      const result = await removeDevice(tx, {
        userId: account.userId,
        deviceId,
        allowLast: false,
      });
      if (result !== "OK") {
        const [code, message] = ERRORS[result];
        return actionError(code, message);
      }
      await recordAudit(tx, {
        actorId: account.userId,
        entity: "auth.user",
        entityId: account.userId,
        action: "QUITAR_DISPOSITIVO",
        after: { deviceId },
      });
      return actionOk(null);
    });
  } catch (error) {
    return toActionError(error, "removeOwnTwoFactorDevice");
  }
}
