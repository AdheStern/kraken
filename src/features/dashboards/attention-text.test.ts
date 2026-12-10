// src/features/dashboards/attention-text.test.ts
// Textos de las atenciones del calendario de actividad (AGENTS.md §6, decisión 2026-12-10).
import { describe, expect, it } from "vitest";
import { countAttentions, describeAttentionDay } from "./attention-text";

describe("textos de atenciones", () => {
  it("singular y plural", () => {
    expect(countAttentions(1)).toBe("1 atención");
    expect(countAttentions(3)).toBe("3 atenciones");
  });

  it("el globo de un día con y sin atenciones", () => {
    expect(describeAttentionDay("2026-12-03", 3, 250)).toBe(
      "3 atenciones · 4 h 10 min el 3 dic 2026",
    );
    expect(describeAttentionDay("2026-12-03", 0, 0)).toBe(
      "Sin atenciones el 3 dic 2026",
    );
  });
});
