// src/domain/sla/sla-watchlist.test.ts
// Tickets abiertos a vigilar por su SLA (AGENTS.md §2.7, decisión 2026-12-12).
import { describe, expect, it } from "vitest";
import { toSlaWatchlist } from "./sla-watchlist";

const clock = (
  id: string,
  status: "EN_CURSO" | "PAUSADO" | "CUMPLIDO" | "INCUMPLIDO",
  elapsedMinutes: number,
  targetMinutes = 100,
) => ({ id, status, elapsedMinutes, targetMinutes });

describe("toSlaWatchlist", () => {
  it("por vencer desde el umbral de aviso, el que vence antes primero", () => {
    const list = toSlaWatchlist(
      [
        clock("74", "EN_CURSO", 74),
        clock("75", "EN_CURSO", 75),
        clock("90", "EN_CURSO", 90),
        clock("corto", "EN_CURSO", 55, 60),
      ],
      75,
    );
    expect(list.dueSoon.map((c) => c.id)).toEqual(["corto", "90", "75"]);
    expect(list.overdue).toEqual([]);
  });

  it("vencidos del más atrasado al menos; en pausa o cumplidos no se vigilan", () => {
    const list = toSlaWatchlist(
      [
        clock("poco", "INCUMPLIDO", 110),
        clock("mucho", "INCUMPLIDO", 400),
        clock("pausa", "PAUSADO", 99),
        clock("ok", "CUMPLIDO", 99),
      ],
      75,
    );
    expect(list.overdue.map((c) => c.id)).toEqual(["mucho", "poco"]);
    expect(list.dueSoon).toEqual([]);
  });
});
