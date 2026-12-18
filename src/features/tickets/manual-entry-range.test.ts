// src/features/tickets/manual-entry-range.test.ts
// Tramo manual en hora de La Paz (UTC−4): el mismo día, y el nocturno que cruza la medianoche (§2.6).
import { describe, expect, it } from "vitest";
import { toManualEntryRange } from "./manual-entry-range";

describe("toManualEntryRange", () => {
  it("dentro del mismo día", () => {
    expect(toManualEntryRange("2026-10-16", "17:30", "19:30")).toEqual({
      startedAt: "2026-10-16T21:30:00.000Z",
      endedAt: "2026-10-16T23:30:00.000Z",
      endDate: "2026-10-16",
      endsNextDay: false,
    });
  });

  it("un fin menor que el inicio termina al día siguiente, también a fin de mes", () => {
    expect(toManualEntryRange("2026-10-31", "22:00", "01:00")).toEqual({
      startedAt: "2026-11-01T02:00:00.000Z",
      endedAt: "2026-11-01T05:00:00.000Z",
      endDate: "2026-11-01",
      endsNextDay: true,
    });
  });

  it("un fin igual al inicio no se mueve: el servidor lo rechaza", () => {
    expect(toManualEntryRange("2026-10-16", "10:00", "10:00").endsNextDay).toBe(
      false,
    );
  });
});
