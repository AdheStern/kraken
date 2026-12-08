// src/server/security/second-factor/trusted-browsers.ts
// Navegadores de confianza de una cuenta del portal: el registro que Better Auth valida y renueva en cada inicio
// de sesión con contraseña (cookie firmada «trust_device», fila «trust-device-*» en auth.verification), su
// emisión al verificar el código y su revocación (AGENTS.md ADR-05, §2.11).
import { createHmac, randomBytes } from "node:crypto";
import type { Tx } from "@/server/db";
import { TRUST_DEVICE_DAYS } from "../two-factor-policy";

// TRAMPA: mismo prefijo, firma y valor que usa el plugin twoFactor de Better Auth 1.7 para reconocerlo.
const PREFIX = "trust-device-";
export const TRUST_DEVICE_COOKIE = "trust_device";
export const TRUST_DEVICE_SECONDS = TRUST_DEVICE_DAYS * 24 * 60 * 60;

type Db = Pick<Tx, "verification">;

// Crea el registro y devuelve el valor de la cookie («firma!identificador»), que se guarda firmada.
export async function createTrustedBrowser(
  db: Db,
  { userId, secret, now }: { userId: string; secret: string; now: Date },
): Promise<string> {
  const identifier = `${PREFIX}${randomBytes(24).toString("base64url")}`;
  await db.verification.create({
    data: {
      id: randomBytes(16).toString("hex"),
      identifier,
      value: userId,
      expiresAt: new Date(now.getTime() + TRUST_DEVICE_SECONDS * 1000),
    },
  });
  const token = createHmac("sha256", secret)
    .update(`${userId}!${identifier}`)
    .digest("base64url");
  return `${token}!${identifier}`;
}

export function countTrustedBrowsers(
  db: Db,
  userId: string,
  now: Date,
): Promise<number> {
  return db.verification.count({
    where: {
      value: userId,
      identifier: { startsWith: PREFIX },
      expiresAt: { gt: now },
    },
  });
}

// REGLA: cambiar la contraseña, quitar un dispositivo o restablecer el segundo factor vuelve a pedir el código en
// todos los navegadores (ADR-05).
export async function revokeTrustedBrowsers(
  db: Db,
  userId: string,
): Promise<void> {
  await db.verification.deleteMany({
    where: { value: userId, identifier: { startsWith: PREFIX } },
  });
}
