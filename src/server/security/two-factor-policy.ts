// src/server/security/two-factor-policy.ts
// Quién debe tener segundo factor (TOTP) y qué pasos del inicio de sesión lo verifican (AGENTS.md ADR-05, §2.11).
// Pura, para probarla sin base.
import type { RoleCode } from "@/generated/prisma/enums";

export const TWO_FACTOR_ISSUER = "Kraken DIMA";

const SECOND_FACTOR_STEPS: Record<string, string> = {
  "/two-factor/verify-totp": "CONTRASENA_TOTP",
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

export function isSecondFactorStep(path: string | undefined): boolean {
  return path !== undefined && path in SECOND_FACTOR_STEPS;
}

// POR QUÉ: la auditoría distingue cómo se entró; la alerta de la cuenta de emergencia busca el prefijo CONTRASENA.
export function toSignInMethod(path: string | undefined): string {
  if (path === "/sign-in/email") return "CONTRASENA";
  return (path && SECOND_FACTOR_STEPS[path]) ?? "ENTRA";
}
