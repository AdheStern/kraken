// src/server/customer-portal/update-customer-account.ts
// Cambia la contraseña (cierra sus sesiones, quita su push y obliga a cambiarla al entrar), restablece el segundo factor y la
// configuración del portal de la cuenta de un cliente (§2.11, ADR-05).
import { hashPassword } from "better-auth/crypto";
import type { Tx } from "@/server/db";
import { clearSecondFactor } from "@/server/security/second-factor/device-codes";
import { revokeTrustedBrowsers } from "@/server/security/second-factor/trusted-browsers";
import { setPortalAccess } from "./create-customer-account";

export type CustomerAccountChange = {
  userId: string;
  password: string;
  seesBags: boolean;
  requestsWork: boolean;
  comments: boolean;
  resetSecondFactor: boolean;
};

export async function updateCustomerAccount(
  tx: Tx,
  change: CustomerAccountChange,
): Promise<{ customerId: string } | null> {
  const profile = await tx.userProfile.findFirst({
    where: {
      userId: change.userId,
      roles: { some: { role: { code: "CLIENTE" } } },
    },
    select: { customerId: true },
  });
  if (!profile?.customerId) return null;
  await setPortalAccess(tx, profile.customerId, change);
  if (change.password) {
    await tx.account.updateMany({
      where: { userId: change.userId, providerId: "credential" },
      data: { password: await hashPassword(change.password) },
    });
    // POR QUÉ: con la contraseña nueva, quien tenía la anterior deja de entrar al instante.
    await tx.session.deleteMany({ where: { userId: change.userId } });
    await tx.pushSubscription.deleteMany({ where: { userId: change.userId } });
    await revokeTrustedBrowsers(tx, change.userId);
    // REGLA: la contraseña que fija el administrador la cambia el cliente al entrar (§2.11).
    await tx.userProfile.update({
      where: { userId: change.userId },
      data: { mustChangePassword: true },
    });
  }
  if (change.resetSecondFactor) {
    // REGLA: al volver a entrar registra un segundo factor nuevo; nadie sigue con una sesión anterior.
    await clearSecondFactor(tx, change.userId);
  }
  return { customerId: profile.customerId };
}
