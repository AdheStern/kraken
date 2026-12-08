// src/server/auth.ts
// Configuración de Better Auth: Entra ID para el personal y email/contraseña con segundo factor (TOTP) solo para la
// cuenta de emergencia del administrador del sistema y las cuentas del portal (AGENTS.md ADR-05, §2.11).
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import {
  auditFailedSecondFactor,
  auditFailedSignIn,
  auditSignIn,
} from "@/server/audit/audit-sign-in";
import {
  canSignInWithPassword,
  ensureUserProfile,
  isAccountDisabled,
} from "@/server/auth-policies";
import { trustedProxiesFromEnv } from "@/server/client-ip";
import { prisma } from "@/server/db";
import { syncEntraRolesFromAccount } from "@/server/entra/sync-entra-roles";
import { TRUST_DEVICE_SECONDS } from "@/server/security/second-factor/trusted-browsers";
import { verifyDevicePlugin } from "@/server/security/second-factor/verify-device-plugin";
import { isSignInLocked } from "@/server/security/sign-in-lockout";
import {
  isSecondFactorStep,
  TWO_FACTOR_ISSUER,
  VERIFY_DEVICE_PATH,
} from "@/server/security/two-factor-policy";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  // REGLA: los roles de Entra se recalculan al iniciar sesión; una sesión de una jornada, sin extenderse sola,
  // hace que sacar a alguien de un grupo o desactivarlo en Entra rija el mismo día (ADR-05).
  session: {
    expiresIn: 60 * 60 * 12,
    disableSessionRefresh: true,
  },
  emailAndPassword: {
    enabled: true,
    // REGLA: nadie se registra solo; la cuenta de emergencia se crea con `pnpm db:seed:admin`.
    disableSignUp: true,
    // REGLA: el mismo mínimo que exige el seed de la cuenta de emergencia (AGENTS.md §10).
    minPasswordLength: 12,
  },
  // POR QUÉ: con dos nodos detrás de HAProxy el conteo en memoria se partía; en la base lo comparten.
  rateLimit: { storage: "database" },
  // REGLA: por HTTP solo quedan abiertos el inicio y el cierre de sesión, el callback de Microsoft y la sesión;
  // el resto (renombrarse, vincular cuentas, ver tokens o sesiones, cambiar la contraseña sin auditoría) lo
  // usaría una cuenta del portal para ir más allá de lo suyo (auditoría de seguridad 2026-12-08). Las llamadas
  // auth.api.* del servidor no pasan por aquí.
  disabledPaths: [
    "/account-info",
    "/change-email",
    "/change-password",
    "/delete-user",
    "/delete-user/callback",
    "/get-access-token",
    "/link-social",
    "/list-accounts",
    "/list-sessions",
    "/refresh-token",
    "/request-password-reset",
    "/reset-password",
    "/revoke-other-sessions",
    "/revoke-session",
    "/revoke-sessions",
    "/send-verification-email",
    "/sign-up/email",
    "/unlink-account",
    "/update-session",
    "/update-user",
    "/verify-email",
    "/verify-password",
    // REGLA: el segundo factor no se apaga ni se reemplaza por HTTP; lo restablece el administrador del sistema.
    // POR QUÉ: los dispositivos (hasta 5, cada uno con su clave) se registran y verifican con lo propio de
    // Kraken; la clave única del plugin no se usa (decisión 2026-12-08).
    "/two-factor/enable",
    "/two-factor/verify-totp",
    "/two-factor/disable",
    "/two-factor/generate-backup-codes",
    "/two-factor/get-totp-uri",
    "/two-factor/send-otp",
    "/two-factor/verify-otp",
  ],
  advanced: {
    // TRAMPA: detrás de FortiGate y HAProxy, X-Forwarded-For trae varios saltos; sin proxies de confianza Better
    // Auth no resuelve la IP y todos comparten un solo cupo de intentos de login.
    ipAddress: { trustedProxies: trustedProxiesFromEnv() },
  },
  // POR QUÉ: los tokens de acceso de Microsoft no se usan después del login; si quedan guardados, van cifrados.
  account: { encryptOAuthTokens: true },
  socialProviders: {
    microsoft: {
      clientId: process.env.ENTRA_CLIENT_ID ?? "",
      clientSecret: process.env.ENTRA_CLIENT_SECRET,
      // REGLA: inquilino único de DIMA; nunca "common" (AGENTS.md ADR-05).
      tenantId: process.env.ENTRA_TENANT_ID,
      prompt: "select_account",
      // POR QUÉ: sin offline_access no se emiten refresh tokens que nadie usa (ADR-05).
      disableDefaultScope: true,
      scope: ["openid", "profile", "email", "User.Read"],
      // POR QUÉ: el avatar mide 32 px; 96 px se ve nítido en pantallas de alta densidad (Graph /me/photos).
      profilePhotoSize: 96,
      // POR QUÉ: nombre y foto siguen a Microsoft 365; sin esto solo se guardan al crear el usuario.
      overrideUserInfoOnSignIn: true,
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // REGLA: solo el paso del código de un dispositivo (y solo para una cuenta del portal) deja un navegador de
      // confianza; un código de respaldo, que se usa al perder el teléfono, nunca (ADR-05).
      if (
        isSecondFactorStep(ctx.path) &&
        ctx.path !== VERIFY_DEVICE_PATH &&
        ctx.body?.trustDevice
      )
        throw APIError.from("BAD_REQUEST", {
          code: "TRUST_DEVICE_DISABLED",
          message: "Trusted devices are disabled",
        });
      if (ctx.path !== "/sign-in/email") return;
      const email: unknown = ctx.body?.email;
      // TRAMPA: mismo error que una contraseña incorrecta para no revelar qué correos existen.
      if (typeof email !== "string" || !(await canSignInWithPassword(email))) {
        await auditFailedSignIn(email, "SIN_ACCESO_CON_CONTRASENA");
        throw APIError.from("UNAUTHORIZED", {
          code: "INVALID_EMAIL_OR_PASSWORD",
          message: "Invalid email or password",
        });
      }
      // REGLA: tras varios intentos fallidos el correo queda bloqueado un rato desde cualquier IP; el intento
      // bloqueado también se audita, así el bloqueo dura mientras siga el ataque.
      if (await isSignInLocked(prisma, email, new Date())) {
        await auditFailedSignIn(email, "BLOQUEO_TEMPORAL");
        throw APIError.from("TOO_MANY_REQUESTS", {
          code: "TOO_MANY_ATTEMPTS",
          message: "Too many attempts",
        });
      }
    }),
    // POR QUÉ: una contraseña incorrecta o una cuenta desactivada no lanza aquí; llega como el error devuelto.
    after: createAuthMiddleware(async (ctx) => {
      const returned = ctx.context.returned;
      if (ctx.path === "/sign-in/email" && isAPIError(returned))
        await auditFailedSignIn(
          ctx.body?.email,
          returned.body?.code ?? "ERROR",
        );
      if (isSecondFactorStep(ctx.path) && isAPIError(returned)) {
        // POR QUÉ: el desafío del segundo factor vive en una cookie firmada que apunta a la cuenta.
        const cookie = ctx.context.createAuthCookie("two_factor");
        const challenge = await ctx.getSignedCookie(
          cookie.name,
          ctx.context.secret,
        );
        const pending = challenge
          ? await ctx.context.internalAdapter.findVerificationValue(challenge)
          : null;
        await auditFailedSecondFactor(
          pending?.value ?? null,
          returned.body?.code ?? "ERROR",
        );
      }
    }),
  },
  databaseHooks: {
    // REGLA: los roles de origen ENTRA se recalculan en cada inicio de sesión con Microsoft, antes de crear la
    // sesión (ADR-05). Si falla, falla el inicio de sesión: nunca se entra con roles viejos.
    account: {
      create: { after: syncEntraRolesFromAccount },
      update: { after: syncEntraRolesFromAccount },
    },
    user: {
      create: {
        after: async (user) => {
          await ensureUserProfile(user.id);
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          if (await isAccountDisabled(session.userId)) {
            throw APIError.from("FORBIDDEN", {
              code: "ACCOUNT_DISABLED",
              message: "Account disabled",
            });
          }
        },
        after: (session, ctx) => auditSignIn(session, ctx),
      },
    },
  },
  // TRAMPA: nextCookies debe ser el último plugin para que las cookies lleguen desde Server Actions.
  plugins: [
    // POR QUÉ: el bloqueo por cuenta del plugin (10 códigos fallidos, 15 min) y el límite de 5 intentos por
    // desafío quedan con sus valores por defecto; un desafío dura 10 min.
    twoFactor({
      issuer: TWO_FACTOR_ISSUER,
      trustDeviceMaxAge: TRUST_DEVICE_SECONDS,
    }),
    verifyDevicePlugin,
    nextCookies(),
  ],
});
