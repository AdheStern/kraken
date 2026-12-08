// src/server/security/two-factor-policy.ts
// Quién debe tener segundo factor (TOTP) y qué pasos del inicio de sesión lo verifican (AGENTS.md ADR-05, §2.11).
// Pura, para probarla sin base.
import type { RoleCode } from "@/generated/prisma/enums";

export const TWO_FACTOR_ISSUER = "Kraken DIMA";

// REGLA: cada cuenta con contraseña registra hasta 5 dispositivos, cada uno con su clave (decisión 2026-12-08).
export const MAX_TWO_FACTOR_DEVICES = 5;

export const VERIFY_DEVICE_PATH = "/two-factor/verify-device";

// REGLA: una cuenta del portal puede marcar un navegador como de confianza: ahí no se pide el código por 30 días,
// la contraseña sí (decisión 2026-12-08). La de emergencia lo pide siempre.
export const TRUST_DEVICE_DAYS = 30;

// Método del inicio de sesión con contraseña en un navegador de confianza (sin código).
export const TRUSTED_SIGN_IN_METHOD = "CONTRASENA_CONFIANZA";

const SECOND_FACTOR_STEPS: Record<string, string> = {
  [VERIFY_DEVICE_PATH]: "CONTRASENA_TOTP",
  "/two-factor/verify-backup-code": "CONTRASENA_RESPALDO",
};

const PASSWORD_ROLES: readonly RoleCode[] = ["ADMIN_SISTEMA", "CLIENTE"];

export type SecondFactorFacts = {
  hasPassword: boolean;
  twoFactorEnabled: boolean;
  roleCodes: readonly RoleCode[];
};

// REGLA: las cuentas que entran con contraseña (la de emergencia y las del portal) no usan nada hasta registrar
// su app autenticadora. El personal entra por Entra ID, que exige su propio MFA.
export function requiresSecondFactorSetup(facts: SecondFactorFacts): boolean {
  return (
    facts.hasPassword &&
    !facts.twoFactorEnabled &&
    facts.roleCodes.some((code) => PASSWORD_ROLES.includes(code))
  );
}

export function canTrustBrowser(roleCodes: readonly RoleCode[]): boolean {
  return roleCodes.includes("CLIENTE");
}

export function isSecondFactorStep(path: string | undefined): boolean {
  return path !== undefined && path in SECOND_FACTOR_STEPS;
}

// POR QUÉ: la auditoría distingue cómo se entró; la alerta de la cuenta de emergencia busca el prefijo CONTRASENA.
export function toSignInMethod(path: string | undefined): string {
  if (path === "/sign-in/email") return "CONTRASENA";
  return (path && SECOND_FACTOR_STEPS[path]) ?? "ENTRA";
}
