// src/server/security/second-factor/totp.ts
// Códigos TOTP (RFC 6238: SHA-1, 6 dígitos, 30 s) con el mismo formato de clave que Better Auth: la clave es el
// texto del secreto y el QR lleva su base32. Devuelve el paso que coincidió para impedir reusar un código.
import { createHmac, timingSafeEqual } from "node:crypto";

const PERIOD_SECONDS = 30;
const DIGITS = 6;
const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function toTotpStep(now: Date): number {
  return Math.floor(now.getTime() / 1000 / PERIOD_SECONDS);
}

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = createHmac("sha1", Buffer.from(secret, "utf8"))
    .update(counter)
    .digest();
  const offset = hmac[hmac.length - 1] & 15;
  const value = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 10 ** DIGITS).padStart(DIGITS, "0");
}

// POR QUÉ: admite un paso antes y uno después por el desfase del reloj del teléfono; solo cuenta un paso
// posterior al último usado, así un código interceptado no vuelve a servir.
export function matchTotpStep(
  secret: string,
  code: string,
  now: Date,
  lastUsedStep: number | null,
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = toTotpStep(now);
  for (const step of [current - 1, current, current + 1]) {
    if (lastUsedStep !== null && step <= lastUsedStep) continue;
    const expected = Buffer.from(totpCode(secret, step));
    if (timingSafeEqual(expected, Buffer.from(code))) return step;
  }
  return null;
}

// Solo para explicar un código rechazado, nunca para aceptarlo: cuántos pasos de 30 s está desfasado el reloj del
// teléfono (fuera de la tolerancia de ±1), buscando hasta `maxSteps` hacia cada lado.
export function findTotpDrift(
  secret: string,
  code: string,
  now: Date,
  maxSteps = 20,
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const current = toTotpStep(now);
  for (let offset = 2; offset <= maxSteps; offset++)
    for (const step of [current - offset, current + offset])
      if (totpCode(secret, step) === code) return step - current;
  return null;
}

export function toTotpUri(
  secret: string,
  issuer: string,
  account: string,
): string {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret: toBase32(Buffer.from(secret, "utf8")),
    issuer,
    digits: String(DIGITS),
    period: String(PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

function toBase32(bytes: Buffer): string {
  let bits = "";
  for (const byte of bytes) bits += byte.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5)
    out += BASE32[Number.parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}
