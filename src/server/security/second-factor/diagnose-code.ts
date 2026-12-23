// src/server/security/second-factor/diagnose-code.ts
// Explica por qué un código del segundo factor no coincidió: la hora del teléfono está desfasada o el código es de
// otra entrada de la app (un dispositivo ya registrado o un alta anterior abandonada). Nunca acepta un código ni
// consume su paso: solo elige el mensaje (AGENTS.md ADR-05).
import { symmetricDecrypt } from "better-auth/crypto";
import type { Tx } from "@/server/db";
import type { SecretKey } from "./device-enrollment";
import { findTotpDrift, matchTotpStep } from "./totp";

type Db = Pick<Tx, "twoFactorDevice">;

export type CodeDiagnosis = "RELOJ" | "OTRO_DISPOSITIVO" | "CODIGO";

// Para `secrets` (los que debían generar el código) y, si se pasa, el usuario cuyos otros dispositivos confirmados
// pudieron generarlo por error.
export async function diagnoseRejectedCode(
  db: Db,
  key: SecretKey,
  input: {
    secrets: string[];
    code: string;
    now: Date;
    otherDevicesOf?: string;
  },
): Promise<CodeDiagnosis> {
  const { secrets, code, now, otherDevicesOf } = input;
  if (secrets.some((secret) => findTotpDrift(secret, code, now) !== null))
    return "RELOJ";
  if (!otherDevicesOf) return "CODIGO";
  const others = await db.twoFactorDevice.findMany({
    where: { userId: otherDevicesOf, confirmedAt: { not: null } },
    select: { secret: true },
  });
  for (const other of others) {
    const secret = await symmetricDecrypt({ key, data: other.secret });
    if (matchTotpStep(secret, code, now, null) !== null)
      return "OTRO_DISPOSITIVO";
  }
  return "CODIGO";
}

// Secretos de los dispositivos confirmados de la cuenta, para diagnosticar el código de «tu dispositivo actual».
export async function confirmedSecrets(
  db: Db,
  key: SecretKey,
  userId: string,
): Promise<string[]> {
  const devices = await db.twoFactorDevice.findMany({
    where: { userId, confirmedAt: { not: null } },
    select: { secret: true },
  });
  return Promise.all(
    devices.map((d) => symmetricDecrypt({ key, data: d.secret })),
  );
}
