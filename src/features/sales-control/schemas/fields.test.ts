// src/features/sales-control/schemas/fields.test.ts
// El TC acepta la coma decimal como punto y conserva sus reglas de 4 decimales y mayor que 0 (AGENTS.md §15.4).
import { describe, expect, it } from "vitest";
import { fxRateField } from "./fields";

describe("fxRateField", () => {
  it("cambia la coma decimal por punto", () => {
    expect(fxRateField.parse("6,96")).toBe("6.96");
    expect(fxRateField.parse(" 6,9650 ")).toBe("6.9650");
    expect(fxRateField.parse("6.97")).toBe("6.97");
  });

  it("sigue rechazando lo que no es un TC", () => {
    expect(fxRateField.safeParse("6,96,1").success).toBe(false);
    expect(fxRateField.safeParse("6,96512").success).toBe(false);
    expect(fxRateField.safeParse("0,00").success).toBe(false);
  });
});
