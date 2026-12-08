// src/server/customer-portal/change-own-password.ts
// El cliente cambia la contraseña de su cuenta del portal (AGENTS.md §2.11): verifica la actual, guarda la nueva,
// cierra sus otras sesiones, olvida sus navegadores de confianza y quita la obligación de cambiarla, en la transacción de la action.
import { hashPassword, verifyPassword } from "better-auth/crypto";
import type { Tx } from "@/server/db";
import { revokeTrustedBrowsers } from "@/server/security/second-factor/trusted-browsers";

export type OwnPasswordChange = {
  userId: string;
  // Sesión desde la que se cambia: sigue abierta.
  sessionId: string;
  currentPassword: string;
  newPassword: string;
};

export type OwnPasswordResult =
  | "CAMBIADA"
  | "ACTUAL_INCORRECTA"
  | "SIN_CONTRASENA";

export async function changeOwnPassword(
  tx: Tx,
  change: OwnPasswordChange,
): Promise<OwnPasswordResult> {
  const account = await tx.account.findFirst({
    where: { userId: change.userId, providerId: "credential" },
    select: { id: true, password: true },
  });
  if (!account?.password) return "SIN_CONTRASENA";
  const matches = await verifyPassword({
    hash: account.password,
    password: change.currentPassword,
  });
  if (!matches) return "ACTUAL_INCORRECTA";
  await tx.account.update({
    where: { id: account.id },
    data: { password: await hashPassword(change.newPassword) },
  });
  // POR QUÉ: quien conocía la contraseña anterior deja de entrar al instante; quien la cambió sigue dentro.
  await tx.session.deleteMany({
    where: { userId: change.userId, id: { not: change.sessionId } },
  });
  await revokeTrustedBrowsers(tx, change.userId);
  await tx.userProfile.update({
    where: { userId: change.userId },
    data: { mustChangePassword: false },
  });
  return "CAMBIADA";
}
