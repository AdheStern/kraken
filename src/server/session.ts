// src/server/session.ts
// Usuario de la sesión actual con sus roles (Data Access Layer). Toda página o action parte de aquí.
// TRAMPA: lee headers(); con Cache Components debe llamarse dentro de un <Suspense>.
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/server/auth";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import { requiresSecondFactorSetup } from "@/server/security/two-factor-policy";
import { toSessionUser } from "@/server/session-user";

type SessionState = { user: SessionUser | null; needsSecondFactor: boolean };

// POR QUÉ: cache() comparte la lectura entre el layout, la página y sus componentes en la misma petición.
const getSessionState = cache(async (): Promise<SessionState> => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { user: null, needsSecondFactor: false };
  const profile = await prisma.userProfile.findUnique({
    where: { userId: session.user.id },
    select: {
      isActive: true,
      mustChangePassword: true,
      roles: { select: { areaId: true, role: { select: { code: true } } } },
      customer: {
        select: {
          id: true,
          isActive: true,
          portalSeesBags: true,
          portalRequests: true,
          portalComments: true,
        },
      },
      user: {
        select: {
          twoFactorEnabled: true,
          accounts: {
            where: { providerId: "credential" },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!profile) return { user: null, needsSecondFactor: false };
  // REGLA: sin su segundo factor, una cuenta con contraseña no tiene usuario: ninguna página, action ni
  // descarga la reconoce hasta registrarlo en /doble-factor (ADR-05).
  if (
    requiresSecondFactorSetup({
      hasPassword: profile.user.accounts.length > 0,
      twoFactorEnabled: profile.user.twoFactorEnabled === true,
      roleCodes: profile.roles.map((r) => r.role.code),
    })
  )
    return { user: null, needsSecondFactor: true };
  return {
    user: toSessionUser(session.user, profile),
    needsSecondFactor: false,
  };
});

export async function getSessionUser(): Promise<SessionUser | null> {
  return (await getSessionState()).user;
}

export async function needsSecondFactorSetup(): Promise<boolean> {
  return (await getSessionState()).needsSecondFactor;
}

export async function requireUser(): Promise<SessionUser> {
  const { user, needsSecondFactor } = await getSessionState();
  if (needsSecondFactor) redirect("/doble-factor");
  if (!user) redirect("/login");
  return user;
}
