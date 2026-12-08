// src/server/audit/audit-sign-in.ts
// Deja en audit.evento cada inicio de sesión y cada intento fallido con contraseña o segundo factor (ADR-14;
// ISO 27001 A.8.15).
// Lo llaman los hooks de Better Auth en src/server/auth.ts.
import { recordAudit } from "@/server/audit/record-audit";
import { prisma, type Tx } from "@/server/db";
import {
  TRUSTED_SIGN_IN_METHOD,
  toSignInMethod,
} from "@/server/security/two-factor-policy";

const MAX_EMAIL_LENGTH = 254;

type SessionRecord = { id: string; userId: string };
type HookContext = { path?: string } | null | undefined;
type Db = Pick<Tx, "auditEvent">;
type SignInDb = Pick<Tx, "auditEvent" | "user">;

// REGLA: sin rastro no hay sesión; si el evento no se guarda, el inicio de sesión falla con él.
export async function auditSignIn(
  session: SessionRecord,
  ctx: HookContext,
  db: SignInDb = prisma,
): Promise<void> {
  // POR QUÉ: con segundo factor, la sesión que abre la contraseña se borra al instante y se espera el código;
  // el inicio de sesión real se audita al verificarlo.
  if (ctx?.path === "/sign-in/email" && (await hasSecondFactor(db, session)))
    return;
  await recordAudit(db, {
    actorId: session.userId,
    entity: "auth.user",
    entityId: session.userId,
    action: "INICIAR_SESION",
    after: {
      method: toSignInMethod(ctx?.path),
      sessionId: session.id,
    },
  });
}

// Inicio de sesión con contraseña en un navegador de confianza: el segundo factor no se pidió (ADR-05).
export async function auditTrustedSignIn(
  session: SessionRecord,
  db: Db = prisma,
): Promise<void> {
  await recordAudit(db, {
    actorId: session.userId,
    entity: "auth.user",
    entityId: session.userId,
    action: "INICIAR_SESION",
    after: { method: TRUSTED_SIGN_IN_METHOD, sessionId: session.id },
  });
}

// POR QUÉ: el correo identifica el intento aunque no exista la cuenta; se recorta para que un cuerpo enorme no
// llene la auditoría (el límite de intentos por IP acota cuántos llegan).
export async function auditFailedSignIn(
  email: unknown,
  reason: string,
  db: Db = prisma,
): Promise<void> {
  const attempted =
    typeof email === "string"
      ? email.trim().toLowerCase().slice(0, MAX_EMAIL_LENGTH)
      : "";
  await recordAudit(db, {
    actorId: null,
    entity: "auth.intento",
    entityId: attempted || "(sin correo)",
    action: "INICIO_FALLIDO",
    after: { reason },
  });
}

export async function auditFailedSecondFactor(
  userId: string | null,
  reason: string,
  db: Db = prisma,
): Promise<void> {
  await recordAudit(db, {
    actorId: null,
    entity: "auth.user",
    entityId: userId ?? "(desafío vencido)",
    action: "DOBLE_FACTOR_FALLIDO",
    after: { reason },
  });
}

async function hasSecondFactor(
  db: SignInDb,
  session: SessionRecord,
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { twoFactorEnabled: true },
  });
  return user?.twoFactorEnabled === true;
}
