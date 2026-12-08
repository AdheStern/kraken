// src/features/auth/actions/start-two-factor-device.ts
// Empieza el alta de un dispositivo del segundo factor: confirma la contraseña (y, si ya hay dispositivos, un código
// de uno de ellos) y devuelve el QR de su clave (AGENTS.md ADR-05).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { runInTransaction } from "@/server/db";
import { verifyDeviceCode } from "@/server/security/second-factor/device-codes";
import { startDeviceEnrollment } from "@/server/security/second-factor/device-enrollment";
import {
  getPasswordAccount,
  getSecretKey,
} from "@/server/security/second-factor/password-account";
import { toTotpUri } from "@/server/security/second-factor/totp";
import { TWO_FACTOR_ISSUER } from "@/server/security/two-factor-policy";
import {
  type StartDeviceInput,
  startDeviceSchema,
} from "../schemas/two-factor-device-schemas";

export async function startTwoFactorDevice(
  input: StartDeviceInput,
): Promise<ActionResult<{ deviceId: string; totpURI: string }>> {
  const parsed = startDeviceSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const account = await getPasswordAccount();
  if (!account)
    return actionError("UNAUTHENTICATED", "Tu sesión expiró. Vuelve a entrar.");
  const { password, name, currentCode } = parsed.data;
  if (!(await account.checkPassword(password)))
    return actionError("VALIDATION", "La contraseña no es correcta.");
  try {
    const key = await getSecretKey();
    return await runInTransaction(async (tx) => {
      if (account.deviceCount > 0) {
        const verified = await verifyDeviceCode(tx, key, {
          userId: account.userId,
          code: currentCode,
          now: new Date(),
        });
        if (!verified)
          return actionError(
            "VALIDATION",
            "El código de tu dispositivo actual no coincide.",
          );
      }
      const started = await startDeviceEnrollment(tx, key, {
        userId: account.userId,
        name,
      });
      if (started === "LIMITE")
        return actionError(
          "INVALID_STATE",
          "Ya tienes 5 dispositivos. Quita uno antes de agregar otro.",
        );
      return actionOk({
        deviceId: started.deviceId,
        totpURI: toTotpUri(started.secret, TWO_FACTOR_ISSUER, account.email),
      });
    });
  } catch (error) {
    return toActionError(error, "startTwoFactorDevice");
  }
}
