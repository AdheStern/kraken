// src/server/security/sign-in-lockout.ts
// Bloqueo temporal del inicio de sesión con contraseña de un correo tras varios intentos fallidos, desde cualquier
// IP: frena la fuerza bruta repartida entre muchas IPs, que el límite por IP no ve (AGENTS.md ADR-05, §2.11).
import type { Tx } from "@/server/db";

// [CONFIRMAR] umbral y ventana; aislados aquí para cambiarlos sin refactor (regla 16).
export const SIGN_IN_LOCKOUT = { maxFailures: 10, windowMinutes: 15 };

type Db = Pick<Tx, "auditEvent">;

// POR QUÉ: cuenta los intentos fallidos que ya deja audit-sign-in.ts; un correo inexistente se bloquea igual,
// así el bloqueo no revela qué cuentas existen. El bloqueo se desliza mientras sigan los intentos.
export async function isSignInLocked(
  db: Db,
  email: string,
  now: Date,
): Promise<boolean> {
  const since = new Date(
    now.getTime() - SIGN_IN_LOCKOUT.windowMinutes * 60_000,
  );
  const failures = await db.auditEvent.count({
    where: {
      entity: "auth.intento",
      entityId: email.trim().toLowerCase(),
      action: "INICIO_FALLIDO",
      createdAt: { gte: since },
    },
  });
  return failures >= SIGN_IN_LOCKOUT.maxFailures;
}
