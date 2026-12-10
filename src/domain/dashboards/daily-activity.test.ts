// src/domain/dashboards/daily-activity.test.ts
// Atenciones por día de La Paz, niveles y ranking del calendario de actividad (AGENTS.md §6, decisión 2026-12-10).
import { describe, expect, it } from "vitest";
import {
  rankByAttentions,
  startOfBusinessDay,
  toAttentionDays,
  toAttentionLevel,
  totalsByDay,
} from "./daily-activity";

const span = (start: string, end: string) => ({
  start: new Date(start),
  end: new Date(end),
});
const entry = (
  userId: string,
  ticketId: string,
  start: string,
  end: string,
) => ({
  userId,
  ticketId,
  ...span(start, end),
});
const year = span("2026-01-01T04:00:00Z", "2027-01-01T04:00:00Z");
const sorted = (days: ReturnType<typeof toAttentionDays>) =>
  days
    .map((d) => [d.date, d.userId, d.ticketId, d.minutes])
    .sort((a, b) => String(a).localeCompare(String(b)));

describe("atenciones por día", () => {
  it("un ticket con varios registros el mismo día es una sola atención", () => {
    const days = toAttentionDays(
      [
        entry("ana", "t1", "2026-12-03T13:00:00Z", "2026-12-03T14:00:00Z"),
        entry("ana", "t1", "2026-12-03T15:00:00Z", "2026-12-03T15:30:00Z"),
        entry("ana", "t2", "2026-12-03T16:00:00Z", "2026-12-03T16:10:00Z"),
      ],
      year,
    );
    expect(sorted(days)).toEqual([
      ["2026-12-03", "ana", "t1", 90],
      ["2026-12-03", "ana", "t2", 10],
    ]);
  });

  it("usa el día de La Paz y un registro que cruza la medianoche cuenta en los dos días", () => {
    // 23:00 del 3 dic a 01:30 del 4 dic en La Paz.
    const days = toAttentionDays(
      [entry("ana", "t1", "2026-12-04T03:00:00Z", "2026-12-04T05:30:00Z")],
      year,
    );
    expect(sorted(days)).toEqual([
      ["2026-12-03", "ana", "t1", 60],
      ["2026-12-04", "ana", "t1", 90],
    ]);
  });

  it("el mismo ticket con dos ingenieros son dos atenciones del equipo, y recorta a la ventana", () => {
    const window = span("2026-12-03T04:00:00Z", "2026-12-04T04:00:00Z");
    const days = toAttentionDays(
      [
        entry("ana", "t1", "2026-12-03T13:00:00Z", "2026-12-03T14:00:00Z"),
        entry("beto", "t1", "2026-12-03T13:00:00Z", "2026-12-03T13:45:00Z"),
        entry("beto", "t2", "2026-12-05T13:00:00Z", "2026-12-05T14:00:00Z"),
      ],
      window,
    );
    expect([...totalsByDay(days)]).toEqual([
      ["2026-12-03", { attentions: 2, minutes: 105 }],
    ]);
  });

  it("el día empieza a la medianoche de La Paz", () => {
    expect(startOfBusinessDay("2026-12-07").toISOString()).toBe(
      "2026-12-07T04:00:00.000Z",
    );
  });
});

describe("niveles", () => {
  it.each([
    [0, 1, 0],
    [1, 1, 1],
    [2, 1, 2],
    [3, 1, 2],
    [4, 1, 3],
    [5, 1, 3],
    [6, 1, 4],
    [1, 5, 1],
    [9, 5, 1],
    [10, 5, 2],
    [20, 5, 3],
    [30, 5, 4],
    [3, 0, 2],
  ])("%i atenciones con %i ingenieros es el nivel %i", (attentions, engineers, level) => {
    expect(toAttentionLevel(attentions, engineers)).toBe(level);
  });
});

describe("ranking por atenciones", () => {
  it("cuenta, ordena por cantidad, desempata por nombre y clave, y corta al límite", () => {
    const ranked = rankByAttentions(
      [
        { key: "c3", label: "Zeta" },
        { key: "c3", label: "Zeta" },
        { key: "c2", label: "Banco Bisa" },
        { key: "c1", label: "ABC" },
        { key: "c0", label: "ABC" },
      ],
      3,
    );
    expect(ranked).toEqual([
      { key: "c3", label: "Zeta", count: 2 },
      { key: "c0", label: "ABC", count: 1 },
      { key: "c1", label: "ABC", count: 1 },
    ]);
  });
});
