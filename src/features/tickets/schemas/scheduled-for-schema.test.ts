// src/features/tickets/schemas/scheduled-for-schema.test.ts
// «Programado para» (AGENTS.md §2.6): hora de La Paz, opcional y completa.
import { describe, expect, it } from "vitest";
import { scheduledForSchema, toScheduledInstant } from "./scheduled-for-schema";

describe("scheduledForSchema", () => {
  it("acepta fecha y hora, o nada", () => {
    for (const value of ["2026-12-16T14:00", null, undefined])
      expect(scheduledForSchema.safeParse(value).success).toBe(true);
  });

  it("rechaza la fecha sin hora, la hora sin fecha y una fecha que no existe", () => {
    for (const value of ["2026-12-16T", "T14:00", "2026-13-45T14:00"])
      expect(scheduledForSchema.safeParse(value).success).toBe(false);
  });

  it("lee la hora en La Paz", () => {
    expect(toScheduledInstant("2026-12-16T14:00")?.toISOString()).toBe(
      "2026-12-16T18:00:00.000Z",
    );
    expect(toScheduledInstant(null)).toBeNull();
  });
});
