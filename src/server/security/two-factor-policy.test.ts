// src/server/security/two-factor-policy.test.ts
// Quién debe registrar su segundo factor y cómo se audita cada paso del acceso (AGENTS.md ADR-05, §2.11).
import { describe, expect, it } from "vitest";
import {
  canTrustBrowser,
  isSecondFactorStep,
  requiresSecondFactorSetup,
  toSignInMethod,
} from "./two-factor-policy";

describe("requiresSecondFactorSetup", () => {
  it("exige el registro a la cuenta del portal y a la de emergencia con contraseña", () => {
    for (const code of ["CLIENTE", "ADMIN_SISTEMA"] as const)
      expect(
        requiresSecondFactorSetup({
          hasPassword: true,
          twoFactorEnabled: false,
          roleCodes: [code],
        }),
      ).toBe(true);
  });

  it("no lo pide con el segundo factor activo, sin contraseña ni al personal con otros roles", () => {
    expect(
      requiresSecondFactorSetup({
        hasPassword: true,
        twoFactorEnabled: true,
        roleCodes: ["CLIENTE"],
      }),
    ).toBe(false);
    expect(
      requiresSecondFactorSetup({
        hasPassword: false,
        twoFactorEnabled: false,
        roleCodes: ["ADMIN_SISTEMA"],
      }),
    ).toBe(false);
    expect(
      requiresSecondFactorSetup({
        hasPassword: true,
        twoFactorEnabled: false,
        roleCodes: ["GERENTE_GENERAL"],
      }),
    ).toBe(false);
  });
});

describe("pasos del acceso", () => {
  it("reconoce los pasos que verifican el segundo factor", () => {
    expect(isSecondFactorStep("/two-factor/verify-device")).toBe(true);
    expect(isSecondFactorStep("/two-factor/verify-totp")).toBe(false);
    expect(isSecondFactorStep("/two-factor/verify-backup-code")).toBe(true);
    expect(isSecondFactorStep("/two-factor/verify-otp")).toBe(false);
    expect(isSecondFactorStep("/sign-in/email")).toBe(false);
    expect(isSecondFactorStep(undefined)).toBe(false);
  });

  it("todo acceso con contraseña lleva el prefijo CONTRASENA", () => {
    expect(toSignInMethod("/sign-in/email")).toBe("CONTRASENA");
    expect(toSignInMethod("/two-factor/verify-device")).toBe("CONTRASENA_TOTP");
    expect(toSignInMethod("/two-factor/verify-backup-code")).toBe(
      "CONTRASENA_RESPALDO",
    );
    expect(toSignInMethod("/callback/:id")).toBe("ENTRA");
    expect(toSignInMethod(undefined)).toBe("ENTRA");
  });
});

describe("canTrustBrowser", () => {
  it("solo la cuenta del portal confía en un navegador; la de emergencia pide siempre el código", () => {
    expect(canTrustBrowser(["CLIENTE"])).toBe(true);
    expect(canTrustBrowser(["ADMIN_SISTEMA"])).toBe(false);
    expect(canTrustBrowser([])).toBe(false);
  });
});
