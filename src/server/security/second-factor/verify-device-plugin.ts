// src/server/security/second-factor/verify-device-plugin.ts
// Paso del código en el inicio de sesión con contraseña: acepta el código de cualquiera de los dispositivos de la
// cuenta (AGENTS.md ADR-05). Usa el desafío que deja el plugin twoFactor (cookie firmada «two_factor») y su mismo
// bloqueo de cuenta; los códigos de respaldo siguen por /two-factor/verify-backup-code.
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { expireCookie, setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { prisma } from "@/server/db";
import { VERIFY_DEVICE_PATH } from "../two-factor-policy";
import { verifyDeviceCode } from "./device-codes";

// REGLA: los mismos topes del plugin twoFactor: 5 códigos por desafío y 10 fallidos seguidos bloquean 15 min.
const ATTEMPTS_PER_CHALLENGE = 5;
const LOCKOUT = { maxFailures: 10, minutes: 15 };

const fail = (
  status: "UNAUTHORIZED" | "BAD_REQUEST" | "TOO_MANY_REQUESTS",
  code: string,
) => APIError.from(status, { code, message: code });

export const verifyDevicePlugin = {
  id: "kraken-two-factor-devices",
  endpoints: {
    verifyDevice: createAuthEndpoint(
      VERIFY_DEVICE_PATH,
      { method: "POST", body: z.object({ code: z.string().max(12) }) },
      async (ctx) => {
        const cookie = ctx.context.createAuthCookie("two_factor");
        const challenge = await ctx.getSignedCookie(
          cookie.name,
          ctx.context.secret,
        );
        const pending = challenge
          ? await ctx.context.internalAdapter.findVerificationValue(challenge)
          : null;
        if (!challenge || !pending || pending.expiresAt < new Date())
          throw fail("UNAUTHORIZED", "INVALID_TWO_FACTOR_COOKIE");
        const userId = pending.value;
        const account = await prisma.twoFactor.findFirst({
          where: { userId },
          select: { id: true, lockedUntil: true },
        });
        if (!account) throw fail("UNAUTHORIZED", "INVALID_TWO_FACTOR_COOKIE");
        if (account.lockedUntil && account.lockedUntil > new Date())
          throw fail("TOO_MANY_REQUESTS", "ACCOUNT_TEMPORARILY_LOCKED");

        const attemptsKey = `2fa-attempts-${challenge}`;
        const attempts = Number(
          (await ctx.context.internalAdapter.findVerificationValue(attemptsKey))
            ?.value ?? 0,
        );
        if (attempts >= ATTEMPTS_PER_CHALLENGE) {
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(
            challenge,
          );
          expireCookie(ctx, cookie);
          throw fail("BAD_REQUEST", "TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE");
        }
        const now = new Date();
        const deviceId = await verifyDeviceCode(
          prisma,
          ctx.context.secretConfig,
          {
            userId,
            code: ctx.body.code.replace(/\s/g, ""),
            now,
          },
        );
        if (!deviceId) {
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(
            attemptsKey,
          );
          await ctx.context.internalAdapter.createVerificationValue({
            identifier: attemptsKey,
            value: String(attempts + 1),
            expiresAt: pending.expiresAt,
          });
          await recordFailure(account.id, now);
          throw fail("UNAUTHORIZED", "INVALID_CODE");
        }
        await prisma.twoFactor.update({
          where: { id: account.id },
          data: { failedVerificationCount: 0, lockedUntil: null },
        });
        // TRAMPA: se consume el desafío antes de abrir la sesión; si otra petición ya lo usó, no abre otra.
        const consumed =
          await ctx.context.internalAdapter.consumeVerificationValue(challenge);
        if (consumed?.value !== userId)
          throw fail("UNAUTHORIZED", "INVALID_TWO_FACTOR_COOKIE");
        await ctx.context.internalAdapter.deleteVerificationByIdentifier(
          attemptsKey,
        );
        const user = await ctx.context.internalAdapter.findUserById(userId);
        if (!user) throw fail("UNAUTHORIZED", "INVALID_TWO_FACTOR_COOKIE");
        const session = await ctx.context.internalAdapter.createSession(userId);
        await setSessionCookie(ctx, { session, user });
        expireCookie(ctx, cookie);
        return ctx.json({ ok: true });
      },
    ),
  },
} satisfies BetterAuthPlugin;

async function recordFailure(twoFactorId: string, now: Date): Promise<void> {
  const row = await prisma.twoFactor.update({
    where: { id: twoFactorId },
    data: { failedVerificationCount: { increment: 1 } },
    select: { failedVerificationCount: true },
  });
  if ((row.failedVerificationCount ?? 0) >= LOCKOUT.maxFailures)
    await prisma.twoFactor.update({
      where: { id: twoFactorId },
      data: { lockedUntil: new Date(now.getTime() + LOCKOUT.minutes * 60_000) },
    });
}
