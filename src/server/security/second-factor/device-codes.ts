// src/server/security/second-factor/device-codes.ts
// Verifica un código contra los dispositivos de una cuenta, quita un dispositivo y apaga el segundo factor
// (AGENTS.md ADR-05).
import { symmetricDecrypt } from "better-auth/crypto";
import type { Tx } from "@/server/db";
import type { SecretKey } from "./device-enrollment";
import { lockAccount } from "./lock-account";
import { matchTotpStep } from "./totp";
import { revokeTrustedBrowsers } from "./trusted-browsers";

type Db = Pick<Tx, "twoFactorDevice">;

// Devuelve el dispositivo que generó el código, o null. TRAMPA: la actualización condicionada al último paso
// hace que dos peticiones con el mismo código no ganen ambas.
export async function verifyDeviceCode(
  db: Db,
  key: SecretKey,
  { userId, code, now }: { userId: string; code: string; now: Date },
): Promise<string | null> {
  const devices = await db.twoFactorDevice.findMany({
    where: { userId, confirmedAt: { not: null } },
    select: { id: true, secret: true, lastUsedStep: true },
  });
  for (const device of devices) {
    const secret = await symmetricDecrypt({ key, data: device.secret });
    const step = matchTotpStep(secret, code, now, device.lastUsedStep);
    if (step === null) continue;
    const claimed = await db.twoFactorDevice.updateMany({
      where: {
        id: device.id,
        OR: [{ lastUsedStep: null }, { lastUsedStep: { lt: step } }],
      },
      data: { lastUsedStep: step, lastUsedAt: now },
    });
    if (claimed.count === 1) return device.id;
  }
  return null;
}

export type RemoveResult = "OK" | "NO_ENCONTRADO" | "ULTIMO";

// REGLA: la cuenta no se queda sin dispositivos por su cuenta; quitar el último lo hace solo quien restablece
// (el administrador), y entonces el segundo factor se apaga y se registra de nuevo al entrar.
export async function removeDevice(
  tx: Tx,
  {
    userId,
    deviceId,
    allowLast,
  }: { userId: string; deviceId: string; allowLast: boolean },
): Promise<RemoveResult> {
  await lockAccount(tx, userId);
  const device = await tx.twoFactorDevice.findFirst({
    where: { id: deviceId, userId },
    select: { confirmedAt: true },
  });
  if (!device) return "NO_ENCONTRADO";
  const confirmed = await tx.twoFactorDevice.count({
    where: { userId, confirmedAt: { not: null } },
  });
  const isLast = device.confirmedAt !== null && confirmed === 1;
  if (isLast && !allowLast) return "ULTIMO";
  if (isLast) await clearSecondFactor(tx, userId);
  else await tx.twoFactorDevice.delete({ where: { id: deviceId } });
  // POR QUÉ: quien usaba ese teléfono pudo dejar un navegador de confianza; todos vuelven a pedir el código.
  await revokeTrustedBrowsers(tx, userId);
  return "OK";
}

// Borra dispositivos, códigos de respaldo, navegadores de confianza y sesiones: al volver a entrar registra un segundo factor nuevo.
export async function clearSecondFactor(tx: Tx, userId: string): Promise<void> {
  await tx.twoFactorDevice.deleteMany({ where: { userId } });
  await tx.twoFactor.deleteMany({ where: { userId } });
  await revokeTrustedBrowsers(tx, userId);
  await tx.user.update({
    where: { id: userId },
    data: { twoFactorEnabled: false },
  });
  await tx.session.deleteMany({ where: { userId } });
}
