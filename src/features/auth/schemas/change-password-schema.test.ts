// src/features/auth/schemas/change-password-schema.test.ts
// Validación del cambio de contraseña del portal (AGENTS.md §2.11): 12+ caracteres, confirmación igual y distinta
// de la actual.
import { describe, expect, it } from "vitest";
import { changePasswordSchema } from "./change-password-schema";

const valid = {
  currentPassword: "la-que-dio-dima",
  newPassword: "la-nueva-de-la-empresa",
  confirmPassword: "la-nueva-de-la-empresa",
};

function firstIssue(input: typeof valid) {
  const result = changePasswordSchema.safeParse(input);
  return result.success ? null : result.error.issues[0];
}

describe("§2.11 cambio de contraseña del portal", () => {
  it("acepta una nueva de 12+ caracteres confirmada", () => {
    expect(changePasswordSchema.safeParse(valid).success).toBe(true);
  });

  it("rechaza una nueva corta", () => {
    expect(
      firstIssue({ ...valid, newPassword: "corta", confirmPassword: "corta" })
        ?.path,
    ).toEqual(["newPassword"]);
  });

  it("rechaza una confirmación distinta", () => {
    expect(
      firstIssue({ ...valid, confirmPassword: "otra-cosa-larga" })?.path,
    ).toEqual(["confirmPassword"]);
  });

  it("rechaza repetir la actual", () => {
    expect(
      firstIssue({
        ...valid,
        newPassword: valid.currentPassword,
        confirmPassword: valid.currentPassword,
      })?.message,
    ).toBe("La contraseña nueva debe ser distinta de la actual.");
  });
});
