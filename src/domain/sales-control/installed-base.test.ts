// src/domain/sales-control/installed-base.test.ts
// Estado de la vigencia y filtros de la base instalada del cliente (AGENTS.md §2.1 "Vigencia").
import { describe, expect, it } from "vitest";
import {
  matchesCoverageFilter,
  toCoverageState,
  toInstalledBaseFilter,
} from "./installed-base";

const TODAY = "2026-12-09";

describe("toCoverageState", () => {
  it("distingue sin vigencia, vencido, por iniciar, por vencer y vigente", () => {
    expect(toCoverageState(TODAY, null, null)).toEqual({
      status: "SIN_VIGENCIA",
      daysLeft: null,
    });
    expect(toCoverageState(TODAY, "2025-12-01", "2026-12-08")).toEqual({
      status: "VENCIDO",
      daysLeft: -1,
    });
    expect(toCoverageState(TODAY, "2027-01-01", "2027-12-31").status).toBe(
      "POR_INICIAR",
    );
    expect(toCoverageState(TODAY, "2026-01-01", "2026-12-09")).toEqual({
      status: "POR_VENCER",
      daysLeft: 0,
    });
    expect(toCoverageState(TODAY, null, "2027-03-09").status).toBe(
      "POR_VENCER",
    );
    expect(toCoverageState(TODAY, null, "2027-03-10")).toEqual({
      status: "VIGENTE",
      daysLeft: 91,
    });
  });
});

describe("matchesCoverageFilter", () => {
  const state = (end: string | null) => toCoverageState(TODAY, null, end);

  it("los tramos de días son acumulativos y no incluyen lo vencido", () => {
    expect(matchesCoverageFilter(state("2026-12-30"), "30")).toBe(true);
    expect(matchesCoverageFilter(state("2026-12-30"), "60")).toBe(true);
    expect(matchesCoverageFilter(state("2027-01-20"), "30")).toBe(false);
    expect(matchesCoverageFilter(state("2026-12-01"), "90")).toBe(false);
  });

  it("vigentes excluye lo vencido y lo que no tiene vigencia; todos los incluye", () => {
    expect(matchesCoverageFilter(state("2028-01-01"), "vigentes")).toBe(true);
    expect(matchesCoverageFilter(state(null), "vigentes")).toBe(false);
    expect(matchesCoverageFilter(state("2026-12-01"), "vencidos")).toBe(true);
    expect(matchesCoverageFilter(state(null), "todos")).toBe(true);
  });

  it("un valor desconocido en la URL vuelve a todos", () => {
    expect(toInstalledBaseFilter("60")).toBe("60");
    expect(toInstalledBaseFilter("otro")).toBe("todos");
  });
});
