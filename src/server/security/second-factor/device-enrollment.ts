// src/server/security/second-factor/device-enrollment.ts
// Alta de un dispositivo del segundo factor: nace pendiente con su clave cifrada y cuenta al confirmar el primer
// código. El primero de la cuenta activa el segundo factor y genera los códigos de respaldo (AGENTS.md ADR-05).
import { randomUUID } from "node:crypto";
import {
  generateRandomString,
  type SecretConfig,
  symmetricDecrypt,
  symmetricEncrypt,
} from "better-auth/crypto";
import type { Tx } from "@/server/db";
import { MAX_TWO_FACTOR_DEVICES } from "../two-factor-policy";
import { type CodeDiagnosis, diagnoseRejectedCode } from "./diagnose-code";
import { lockAccount } from "./lock-account";
import { matchTotpStep } from "./totp";

export type SecretKey = string | SecretConfig;

const BACKUP_CODES = 10;

export async function startDeviceEnrollment(
  tx: Tx,
  key: SecretKey,
  { userId, name }: { userId: string; name: string },
): Promise<{ deviceId: string; secret: string } | "LIMITE"> {
  await lockAccount(tx, userId);
  // POR QUÉ: un alta abandonada no ocupa lugar; empezar otra la reemplaza.
  await tx.twoFactorDevice.deleteMany({ where: { userId, confirmedAt: null } });
  if (
    (await tx.twoFactorDevice.count({ where: { userId } })) >=
    MAX_TWO_FACTOR_DEVICES
  )
    return "LIMITE";
  const secret = generateRandomString(32);
  const device = await tx.twoFactorDevice.create({
    data: {
      userId,
      name,
      secret: await symmetricEncrypt({ key, data: secret }),
    },
    select: { id: true },
  });
  return { deviceId: device.id, secret };
}

export type ConfirmResult =
  | { backupCodes: string[] | null }
  | "NO_ENCONTRADO"
  | "LIMITE"
  | CodeDiagnosis;

export async function confirmDeviceEnrollment(
  tx: Tx,
  key: SecretKey,
  input: { userId: string; deviceId: string; code: string; now: Date },
): Promise<ConfirmResult> {
  const { userId, deviceId, code, now } = input;
  await lockAccount(tx, userId);
  const device = await tx.twoFactorDevice.findFirst({
    where: { id: deviceId, userId, confirmedAt: null },
    select: { secret: true },
  });
  if (!device) return "NO_ENCONTRADO";
  const confirmed = await tx.twoFactorDevice.count({
    where: { userId, confirmedAt: { not: null } },
  });
  if (confirmed >= MAX_TWO_FACTOR_DEVICES) return "LIMITE";
  const secret = await symmetricDecrypt({ key, data: device.secret });
  const step = matchTotpStep(secret, code, now, null);
  // POR QUÉ: cada alta tiene su clave y la app conserva las entradas de altas anteriores; el mensaje dice si se
  // usó otra entrada o si la hora del teléfono está desfasada, que son los dos casos que confunden.
  if (step === null)
    return diagnoseRejectedCode(tx, key, {
      secrets: [secret],
      code,
      now,
      otherDevicesOf: userId,
    });
  await tx.twoFactorDevice.update({
    where: { id: deviceId },
    data: { confirmedAt: now, lastUsedStep: step, lastUsedAt: now },
  });
  if (confirmed > 0) return { backupCodes: null };
  return { backupCodes: await enableSecondFactor(tx, key, userId) };
}

// POR QUÉ: los códigos de respaldo y el bloqueo de la cuenta siguen en la fila de Better Auth, con su mismo
// formato, para que su verificación de códigos de respaldo los lea; su clave TOTP no se usa.
async function enableSecondFactor(
  tx: Tx,
  key: SecretKey,
  userId: string,
): Promise<string[]> {
  const codes = Array.from({ length: BACKUP_CODES }, () =>
    generateRandomString(10, "a-z", "0-9", "A-Z"),
  ).map((c) => `${c.slice(0, 5)}-${c.slice(5)}`);
  await tx.twoFactor.deleteMany({ where: { userId } });
  await tx.twoFactor.create({
    data: {
      id: randomUUID(),
      userId,
      secret: await symmetricEncrypt({ key, data: generateRandomString(32) }),
      backupCodes: await symmetricEncrypt({ key, data: JSON.stringify(codes) }),
      verified: true,
    },
  });
  await tx.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: true },
  });
  return codes;
}
