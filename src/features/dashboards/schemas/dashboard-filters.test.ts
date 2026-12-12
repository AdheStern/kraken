// src/features/dashboards/schemas/dashboard-filters.test.ts
// Filtros de los tableros en la URL (AGENTS.md §6): periodos válidos, valores por defecto y vuelta al token.
import { describe, expect, it } from "vitest";
import { parseDashboardFilters, periodToken } from "./dashboard-filters";

const clock = { now: () => new Date("2026-10-23T15:00:00Z") };

describe("filtros de los tableros", () => {
  it("lee mes, quarter y año, y los vuelve a escribir igual", () => {
    for (const token of ["2026-03", "2026-Q2", "2025"]) {
      const { period } = parseDashboardFilters({ periodo: token }, clock);
      expect(periodToken(period)).toBe(token);
    }
  });

  it("un enlace anterior con «T» abre el mismo quarter", () => {
    const { period } = parseDashboardFilters({ periodo: "2026-T4" }, clock);
    expect(periodToken(period)).toBe("2026-Q4");
  });

  it("sin periodo o con uno inválido usa el mes en curso de La Paz", () => {
    for (const periodo of [undefined, "2026-13", "ayer", ["2026", "2025"]]) {
      expect(parseDashboardFilters({ periodo }, clock).period).toEqual({
        kind: "MES",
        year: 2026,
        index: 10,
      });
    }
  });

  it("área, ciudad y desglose; un desglose desconocido vuelve a área", () => {
    expect(
      parseDashboardFilters(
        { area: "a1", ciudad: "", desglose: "comercial" },
        clock,
      ),
    ).toMatchObject({ areaId: "a1", cityId: null, dimension: "COMERCIAL" });
    expect(parseDashboardFilters({ desglose: "color" }, clock).dimension).toBe(
      "AREA",
    );
  });

  it("origen: por defecto solo clientes; acepta internos y todos", () => {
    expect(parseDashboardFilters({}, clock).origin).toBe("CLIENTES");
    expect(parseDashboardFilters({ origen: "internos" }, clock).origin).toBe(
      "INTERNOS",
    );
    expect(parseDashboardFilters({ origen: "TODOS" }, clock).origin).toBe(
      "TODOS",
    );
    expect(parseDashboardFilters({ origen: "otro" }, clock).origin).toBe(
      "CLIENTES",
    );
  });

  it("cliente solo si es un uuid; otro texto no filtra", () => {
    const id = "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b";
    expect(parseDashboardFilters({ cliente: id }, clock).customerId).toBe(id);
    for (const cliente of ["DIMA", "1; drop", ""])
      expect(parseDashboardFilters({ cliente }, clock).customerId).toBeNull();
  });
});

describe("opciones de periodo", () => {
  it("del en curso hacia atrás, con su nombre", async () => {
    const { periodOptions } = await import("./dashboard-filters");
    const months = periodOptions("MES", clock);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ token: "2026-10", label: "octubre 2026" });
    expect(months[11].token).toBe("2025-11");
    expect(periodOptions("TRIMESTRE", clock)[1]).toEqual({
      token: "2026-Q3",
      label: "Q3 2026",
    });
    expect(periodOptions("ANIO", clock).map((o) => o.token)).toEqual([
      "2026",
      "2025",
      "2024",
      "2023",
      "2022",
    ]);
  });
});
