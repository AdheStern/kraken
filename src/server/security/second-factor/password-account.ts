// src/server/security/second-factor/password-account.ts
// La cuenta con contraseña de la sesión actual (portal o emergencia), aunque aún no tenga segundo factor: es la
// única que registra o quita dispositivos (AGENTS.md ADR-05).
import { verifyPassword } from "better-auth/crypto";
import { headers } from "next/headers";
import { auth } from "@/server/auth";
import { prisma } from "@/server/db";
import { requiresSecondFactorSetup } from "../two-factor-policy";

export type PasswordAccount = {
  userId: string;
  email: string;
  deviceCount: number;
  checkPassword: (password: string) => Promise<boolean>;
};

export async function getPasswordAccount(): Promise<PasswordAccount | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      email: true,
      profile: {
        select: {
          isActive: true,
          roles: { select: { role: { select: { code: true } } } },
        },
      },
      accounts: {
        where: { providerId: "credential" },
        select: { password: true },
      },
      devices: { where: { confirmedAt: { not: null } }, select: { id: true } },
    },
  });
  const hash = user?.accounts[0]?.password;
  if (!user?.profile?.isActive || !hash) return null;
  // POR QUÉ: la misma regla que decide quién debe tener segundo factor decide quién lo gestiona.
  const isPasswordRole = requiresSecondFactorSetup({
    hasPassword: true,
    twoFactorEnabled: false,
    roleCodes: user.profile.roles.map((r) => r.role.code),
  });
  if (!isPasswordRole) return null;
  return {
    userId: session.user.id,
    email: user.email,
    deviceCount: user.devices.length,
    checkPassword: (password) => verifyPassword({ hash, password }),
  };
}

export async function getSecretKey() {
  return (await auth.$context).secretConfig;
}
