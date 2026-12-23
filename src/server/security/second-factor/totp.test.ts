// src/server/security/second-factor/totp.test.ts
// TOTP contra el vector del RFC 6238 y las reglas de uso único y desfase de reloj (AGENTS.md ADR-05).
import { describe, expect, it } from "vitest";
import {
  findTotpDrift,
  matchTotpStep,
  toTotpStep,
  toTotpUri,
  totpCode,
} from "./totp";

// RFC 6238, apéndice B (SHA-1): clave «12345678901234567890», T = 59 s → 94287082 (8 dígitos) → 287082.
const RFC_SECRET = "12345678901234567890";
const AT_59 = new Date(59_000);

describe("totp", () => {
  it("reproduce el vector del RFC 6238", () => {
    expect(totpCode(RFC_SECRET, toTotpStep(AT_59))).toBe("287082");
  });

  it("acepta el paso anterior y el siguiente por desfase, no más", () => {
    const now = new Date(1_765_000_000_000);
    const step = toTotpStep(now);
    expect(
      matchTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now, null),
    ).toBe(step - 1);
    expect(
      matchTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now, null),
    ).toBe(step + 1);
    expect(
      matchTotpStep(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now, null),
    ).toBeNull();
  });

  it("un código ya usado (o uno anterior) no vuelve a servir", () => {
    const now = new Date(1_765_000_000_000);
    const step = toTotpStep(now);
    const code = totpCode(RFC_SECRET, step);
    expect(matchTotpStep(RFC_SECRET, code, now, step)).toBeNull();
    expect(matchTotpStep(RFC_SECRET, code, now, step - 1)).toBe(step);
  });

  it("mide el desfase del reloj fuera de la tolerancia, solo para explicar el rechazo", () => {
    const now = new Date(1_765_000_000_000);
    const step = toTotpStep(now);
    const code = (offset: number) => totpCode(RFC_SECRET, step + offset);
    expect(findTotpDrift(RFC_SECRET, code(-6), now)).toBe(-6);
    expect(findTotpDrift(RFC_SECRET, code(4), now)).toBe(4);
    expect(findTotpDrift(RFC_SECRET, code(0), now)).toBeNull();
    expect(findTotpDrift(RFC_SECRET, code(40), now)).toBeNull();
  });

  it("rechaza lo que no son 6 dígitos", () => {
    expect(matchTotpStep(RFC_SECRET, "28708", AT_59, null)).toBeNull();
    expect(matchTotpStep(RFC_SECRET, "abcdef", AT_59, null)).toBeNull();
  });

  it("el QR lleva el secreto en base32, como lo espera la app autenticadora", () => {
    const uri = new URL(toTotpUri(RFC_SECRET, "Kraken DIMA", "a@b.c"));
    expect(uri.protocol).toBe("otpauth:");
    expect(uri.searchParams.get("secret")).toBe(
      "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
    );
  });
});
