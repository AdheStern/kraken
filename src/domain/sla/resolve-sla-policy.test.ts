// src/domain/sla/resolve-sla-policy.test.ts
// Política de SLA de un ticket: la propia del cliente antes que la general (AGENTS.md §2.7, decisión 2026-12-12).
import { describe, expect, it } from "vitest";
import { resolveSlaPolicy } from "./resolve-sla-policy";

const general = { id: "general", customerId: null, isActive: true };
const own = { id: "propia", customerId: "c1", isActive: true };
const other = { id: "de otro", customerId: "c2", isActive: true };

describe("resolveSlaPolicy", () => {
  it("usa la propia del cliente antes que la general", () => {
    expect(resolveSlaPolicy([general, other, own], "c1")?.id).toBe("propia");
  });

  it("sin propia, o con la propia inactiva, usa la general", () => {
    expect(resolveSlaPolicy([general, other], "c1")?.id).toBe("general");
    expect(
      resolveSlaPolicy([general, { ...own, isActive: false }], "c1")?.id,
    ).toBe("general");
  });

  it("nunca usa la de otro cliente ni una general inactiva", () => {
    expect(
      resolveSlaPolicy([{ ...general, isActive: false }, other], "c1"),
    ).toBeNull();
  });
});
