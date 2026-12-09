// src/domain/calendar/business-days.test.ts
// Días hábiles de una ciudad (AGENTS.md §2.5): con franjas de oficina y sin feriado nacional ni de la ciudad.
import { describe, expect, it } from "vitest";
import type { BusinessCalendar } from "./business-calendar";
import { addBusinessDays, isBusinessDay } from "./business-days";

const LA_PAZ: BusinessCalendar = {
  slots: [1, 2, 3, 4, 5].map((weekday) => ({
    weekday,
    startMinute: 510,
    endMinute: 1110,
  })),
  holidays: new Set(["2026-12-25", "2026-12-14"]),
};

describe("isBusinessDay", () => {
  it("es hábil un día con franjas y no lo son el fin de semana ni el feriado", () => {
    expect(isBusinessDay("2026-12-09", LA_PAZ)).toBe(true);
    expect(isBusinessDay("2026-12-12", LA_PAZ)).toBe(false);
    expect(isBusinessDay("2026-12-13", LA_PAZ)).toBe(false);
    expect(isBusinessDay("2026-12-25", LA_PAZ)).toBe(false);
  });
});

describe("addBusinessDays", () => {
  it("cuenta desde el día siguiente y salta fin de semana y feriados", () => {
    expect(addBusinessDays("2026-12-09", 1, LA_PAZ)).toBe("2026-12-10");
    // Mié 9 → jue 10, vie 11, (sáb, dom, lun 14 feriado) mar 15.
    expect(addBusinessDays("2026-12-09", 3, LA_PAZ)).toBe("2026-12-15");
    expect(addBusinessDays("2026-12-23", 2, LA_PAZ)).toBe("2026-12-28");
  });

  it("desde un sábado cuenta desde el lunes", () => {
    expect(addBusinessDays("2026-12-05", 1, LA_PAZ)).toBe("2026-12-07");
  });

  it("cero días es el mismo día y una ciudad sin franjas no tiene plazo", () => {
    expect(addBusinessDays("2026-12-09", 0, LA_PAZ)).toBe("2026-12-09");
    expect(
      addBusinessDays("2026-12-09", 3, { slots: [], holidays: new Set() }),
    ).toBeNull();
  });
});
