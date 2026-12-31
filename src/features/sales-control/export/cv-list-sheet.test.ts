// src/features/sales-control/export/cv-list-sheet.test.ts
// Excel consolidado de CV: las columnas de la tabla, y el costo solo si el usuario lo ve (AGENTS.md §5, regla 12).
import { describe, expect, it } from "vitest";
import type { CvListRow } from "../types";
import { cvListSheet } from "./cv-list-sheet";

const cv: CvListRow = {
  id: "1",
  code: "132LP-25",
  isOpeningBalance: false,
  versionLabel: "132LP-25 v2",
  title: "Renovación",
  customerName: "Banco Uno",
  cityCode: "LP",
  status: "EN_APROBACION",
  totalCostUsd: "382.81",
  totalSaleUsd: "1116.56",
  hasFinalPrice: false,
  updatedAt: "2026-12-31T02:00:00.000Z",
  areas: ["DIMANET", "DIMATEL"],
  sellers: [
    { id: "a", name: "Ana", image: null },
    { id: "b", name: "Beto", image: null },
  ],
};

const headers = (cvs: CvListRow[]) =>
  cvListSheet(cvs).columns.map((c) => c.header);

describe("cvListSheet", () => {
  it("lleva las columnas de la tabla en su orden, con la fecha de La Paz", () => {
    expect(headers([cv])).toEqual([
      "Código",
      "Título",
      "Cliente",
      "Área",
      "Vendedor",
      "Estado",
      "Costo USD",
      "Venta USD",
      "Actualizado",
    ]);
    expect(cvListSheet([cv]).rows).toEqual([
      {
        code: "132LP-25 v2",
        title: "Renovación",
        customer: "Banco Uno",
        areas: "DIMANET / DIMATEL",
        sellers: "Ana / Beto",
        status: "En aprobación",
        cost: 382.81,
        sale: 1116.56,
        updated: "30/12/2026",
      },
    ]);
  });

  it("sin costos visibles no trae la columna ni el dato", () => {
    const hidden = { ...cv, totalCostUsd: null };
    expect(headers([hidden])).not.toContain("Costo USD");
    expect(cvListSheet([hidden]).rows[0]).not.toHaveProperty("cost");
  });

  it("deja vacío el costo del CV que el usuario no ve", () => {
    const { rows } = cvListSheet([cv, { ...cv, totalCostUsd: null }]);
    expect(rows.map((r) => r.cost)).toEqual([382.81, null]);
  });
});
