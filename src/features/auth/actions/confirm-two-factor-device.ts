// src/features/auth/actions/confirm-two-factor-device.ts
// Confirma un dispositivo nuevo con su primer código; el primero de la cuenta activa el segundo factor y devuelve
// los códigos de respaldo, que no se vuelven a mostrar (AGENTS.md ADR-05).
"use server";

import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { toActionError } from "@/server/action-errors";
import { recordAudit } from "@/server/audit/record-audit";
import { runInTransaction } from "@/server/db";
import { confirmDeviceEnrollment } from "@/server/security/second-factor/device-enrollment";
import {
  getPasswordAccount,
  getSecretKey,
} from "@/server/security/second-factor/password-account";
import {
  type ConfirmDeviceInput,
  confirmDeviceSchema,
} from "../schemas/two-factor-device-schemas";

const ERRORS = {
  NO_ENCONTRADO: ["NOT_FOUND", "El alta venció. Empieza de nuevo."],
  LIMITE: ["INVALID_STATE", "Ya tienes 5 dispositivos. Quita uno antes."],
  CODIGO: [
    "VALIDATION",
    "El código no coincide. En la app, usa la entrada que acabas de escanear (lleva el nombre de este dispositivo) y escribe el código que muestra ahora. Si quedaron entradas de Kraken de intentos anteriores, bórralas: ya no sirven.",
  ],
  OTRO_DISPOSITIVO: [
    "VALIDATION",
    "Ese código es de un dispositivo que ya tienes registrado, no del nuevo. En la app, elige la entrada que acabas de escanear (lleva el nombre de este dispositivo).",
  ],
  RELOJ: [
    "VALIDATION",
    "El código es de otra hora: el reloj del dispositivo está desfasado. Activa la fecha y hora automáticas en el dispositivo y escribe el código nuevo.",
  ],
} as const;

export async function confirmTwoFactorDevice(
  input: ConfirmDeviceInput,
): Promise<ActionResult<{ backupCodes: string[] | null }>> {
  const parsed = confirmDeviceSchema.safeParse(input);
  if (!parsed.success)
    return actionError("VALIDATION", parsed.error.issues[0].message);
  const account = await getPasswordAccount();
  if (!account)
    return actionError("UNAUTHENTICATED", "Tu sesión expiró. Vuelve a entrar.");
  try {
    const key = await getSecretKey();
    return await runInTransaction(async (tx) => {
      const result = await confirmDeviceEnrollment(tx, key, {
        userId: account.userId,
        deviceId: parsed.data.deviceId,
        code: parsed.data.code,
        now: new Date(),
      });
      if (typeof result === "string") {
        const [code, message] = ERRORS[result];
        return actionError(code, message);
      }
      await recordAudit(tx, {
        actorId: account.userId,
        entity: "auth.user",
        entityId: account.userId,
        action: "AGREGAR_DISPOSITIVO",
        after: { deviceId: parsed.data.deviceId },
      });
      return actionOk(result);
    });
  } catch (error) {
    return toActionError(error, "confirmTwoFactorDevice");
  }
}
