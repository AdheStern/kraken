// src/domain/dashboards/activity-calendar.test.ts
// Calendario de actividad: semanas de lunes a domingo, días futuros, etiquetas de mes y semana pedida en la URL
// (AGENTS.md §6, decisión 2026-12-10).
import { describe, expect, it } from "vitest";
import {
  buildActivityWeeks,
  toMonthMarks,
  toWeekStart,
  weekDays,
} from "./activity-calendar";

describe("semanas del calendario", () => {
  // El jueves 10 dic 2026; su semana empieza el lunes 7.
  const weeks = buildActivityWeeks(
    new Map([
      ["2026-12-07", { attentions: 3, minutes: 150 }],
      ["2026-12-11", { attentions: 1, minutes: 60 }],
    ]),
    "2026-12-10",
    3,
  );

  it("termina en la semana de hoy y cada columna va de lunes a domingo", () => {
    expect(weeks).toHaveLength(3);
    expect(weeks[0]?.[0]?.date).toBe("2026-11-23");
    expect(weeks[2]?.map((d) => d.date)).toEqual(weekDays("2026-12-07"));
  });

  it("pone atenciones, minutos y nivel, y los días posteriores a hoy van vacíos", () => {
    const current = weeks[2] ?? [];
    expect(current[0]).toMatchObject({ attentions: 3, minutes: 150, level: 2 });
    expect(current[3]).toMatchObject({ isFuture: false, attentions: 0 });
    expect(current[4]).toMatchObject({
      isFuture: true,
      attentions: 0,
      level: 0,
    });
  });

  it("en un equipo los niveles se escalan por sus ingenieros", () => {
    const team = buildActivityWeeks(
      new Map([["2026-12-07", { attentions: 3, minutes: 150 }]]),
      "2026-12-10",
      1,
      3,
    );
    expect(team[0]?.[0]?.level).toBe(1);
  });
});

describe("marcas de mes", () => {
  it("nombra en español el mes sobre la columna que contiene su día 1", () => {
    const weeks = buildActivityWeeks(new Map(), "2026-12-10", 9);
    // Lunes: 12 oct, 19, 26 (llega al 1 nov) · 2 nov, 9, 16, 23, 30 (llega al 1 dic) · 7 dic.
    expect(toMonthMarks(weeks)).toEqual([
      null,
      null,
      "nov",
      null,
      null,
      null,
      null,
      "dic",
      null,
    ]);
  });
});

describe("semana pedida", () => {
  it.each([
    ["2026-12-09", "2026-12-07"],
    ["2026-12-13", "2026-12-07"],
    [undefined, "2026-12-07"],
    ["2026-02-30", "2026-12-07"],
    ["basura", "2026-12-07"],
    ["2026-11-30", "2026-11-30"],
  ])("%s cae en la semana del %s", (value, monday) => {
    expect(toWeekStart(value, "2026-12-10")).toBe(monday);
  });
});
