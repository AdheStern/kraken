// src/domain/tickets/conformity-window.test.ts
// Ventana de la conformidad del cliente (AGENTS.md §2.11, decisión 2026-12-09): siempre con el ticket resuelto y,
// tras el cierre, hasta N días hábiles después.
import { fromZonedTime } from "date-fns-tz";
import { describe, expect, it } from "vitest";
import type { BusinessCalendar } from "@/domain/calendar/business-calendar";
import {
  type ConformityWindowInput,
  conformityWindow,
  isPastDeadline,
} from "./conformity-window";

const lp = (local: string) => fromZonedTime(local, "America/La_Paz");

const LA_PAZ: BusinessCalendar = {
  slots: [1, 2, 3, 4, 5].map((weekday) => ({
    weekday,
    startMinute: 510,
    endMinute: 1110,
  })),
  holidays: new Set(["2026-12-14"]),
};

const base: ConformityWindowInput = {
  status: "RESUELTO",
  conformity: "PENDIENTE",
  resolvedAt: lp("2026-12-09T17:00"),
  closedAt: null,
  calendar: LA_PAZ,
  days: 3,
  now: lp("2026-12-09T18:00"),
};

describe("conformityWindow", () => {
  it("con el ticket resuelto responde siempre y el plazo cuenta días hábiles", () => {
    expect(conformityWindow(base)).toEqual({
      canAnswer: true,
      deadline: "2026-12-15",
    });
    expect(
      conformityWindow({ ...base, now: lp("2026-12-30T10:00") }).canAnswer,
    ).toBe(true);
  });

  it("sin espera (respondido o fuera del ciclo) no hay plazo", () => {
    expect(conformityWindow({ ...base, conformity: null })).toEqual({
      canAnswer: true,
      deadline: null,
    });
    expect(
      conformityWindow({ ...base, status: "CERRADO", conformity: "CONFORME" }),
    ).toEqual({ canAnswer: false, deadline: null });
  });

  it("tras el cierre responde hasta el último día hábil del plazo, inclusive", () => {
    const closed: ConformityWindowInput = {
      ...base,
      status: "CERRADO",
      conformity: "SIN_RESPUESTA",
      closedAt: lp("2026-12-10T09:00"),
    };
    expect(
      conformityWindow({ ...closed, now: lp("2026-12-16T23:59") }),
    ).toEqual({ canAnswer: true, deadline: "2026-12-16" });
    expect(
      conformityWindow({ ...closed, now: lp("2026-12-17T00:01") }).canAnswer,
    ).toBe(false);
  });

  it("en otros estados no se responde", () => {
    expect(conformityWindow({ ...base, status: "EN_PROGRESO" }).canAnswer).toBe(
      false,
    );
  });
});

describe("isPastDeadline", () => {
  it("vence al terminar el día civil de La Paz", () => {
    expect(isPastDeadline("2026-12-15", lp("2026-12-15T23:59"))).toBe(false);
    expect(isPastDeadline("2026-12-15", lp("2026-12-16T00:00"))).toBe(true);
  });
});
