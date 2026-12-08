// tests/integration/sign-in-lockout.int.test.ts
// Bloqueo temporal del inicio de sesión con contraseña por correo (AGENTS.md ADR-05, §2.11): se bloquea al
// llegar al umbral de intentos fallidos dentro de la ventana, sin importar la IP, y se libera al salir de ella.
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import {
  isSignInLocked,
  SIGN_IN_LOCKOUT,
} from "@/server/security/sign-in-lockout";
import { createTestPrisma } from "./test-db";

const db = createTestPrisma();
afterAll(() => db.$disconnect());

const NOW = new Date("2026-12-08T15:00:00Z");
const minutesAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);

async function failures(email: string, count: number, at: Date) {
  await db.auditEvent.createMany({
    data: Array.from({ length: count }, () => ({
      entity: "auth.intento",
      entityId: email,
      action: "INICIO_FALLIDO",
      after: { reason: "INVALID_EMAIL_OR_PASSWORD" },
      createdAt: at,
    })),
  });
}

describe("isSignInLocked", () => {
  it("bloquea al llegar al umbral dentro de la ventana, sin distinguir mayúsculas", async () => {
    const email = `portal-${randomUUID()}@cliente.test`;
    await failures(email, SIGN_IN_LOCKOUT.maxFailures - 1, minutesAgo(5));
    expect(await isSignInLocked(db, email, NOW)).toBe(false);
    await failures(email, 1, minutesAgo(1));
    expect(await isSignInLocked(db, email.toUpperCase(), NOW)).toBe(true);
  });

  it("los intentos fuera de la ventana no cuentan; otro correo no se ve afectado", async () => {
    const email = `portal-${randomUUID()}@cliente.test`;
    await failures(
      email,
      SIGN_IN_LOCKOUT.maxFailures,
      minutesAgo(SIGN_IN_LOCKOUT.windowMinutes + 1),
    );
    expect(await isSignInLocked(db, email, NOW)).toBe(false);
    expect(
      await isSignInLocked(db, `otro-${randomUUID()}@cliente.test`, NOW),
    ).toBe(false);
  });
});
