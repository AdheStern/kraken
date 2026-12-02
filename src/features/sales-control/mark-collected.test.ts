// src/features/sales-control/mark-collected.test.ts
// Cobro de varias líneas a la vez y su resumen (AGENTS.md §2.1, decisión 2026-12-02): alcance por lote, tecnología,
// proveedor o área, solo ítems guardados, factura solo donde falta y el % que no llega a 100 con algo pendiente.
import { describe, expect, it } from "vitest";
import { summarizeCollection } from "./billing-summary";
import { blankLine } from "./components/lines/use-cv-lines-state";
import { markCollected } from "./mark-collected";
import type { CvLineDraft } from "./schemas/cv-lines-schema";

const item = (overrides: Partial<CvLineDraft> = {}): CvLineDraft => ({
  ...blankLine("ITEM", null),
  id: crypto.randomUUID(),
  ...overrides,
});

describe("markCollected", () => {
  it("cobra todos los ítems guardados y deja notas y líneas nuevas", () => {
    const note = { ...blankLine("NOTA", null), id: "n1" };
    const unsaved = blankLine("ITEM", null);
    const lines = [item(), item({ collected: true }), note, unsaved];
    const result = markCollected(lines, { kind: "ALL" }, { collected: true });
    expect(result.touched).toBe(1);
    expect(result.lines.map((l) => l.collected)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(result.lines[2]).toBe(note);
  });

  it("por lote, tecnología, proveedor o área cambia solo esas líneas", () => {
    const lines = [
      item({ groupKey: "lote-1", technologyId: "t-cisco" }),
      item({ supplierId: "s-ingram", areaId: "a-net" }),
    ];
    const collectedBy = (scope: Parameters<typeof markCollected>[1]) =>
      markCollected(lines, scope, { collected: true }).lines.map(
        (l) => l.collected,
      );
    expect(collectedBy({ kind: "GROUP", groupKey: "lote-1" })).toEqual([
      true,
      false,
    ]);
    expect(collectedBy({ kind: "GROUP", groupKey: null })).toEqual([
      false,
      true,
    ]);
    expect(collectedBy({ kind: "TECHNOLOGY", id: "t-cisco" })).toEqual([
      true,
      false,
    ]);
    expect(collectedBy({ kind: "SUPPLIER", id: "s-ingram" })).toEqual([
      false,
      true,
    ]);
    expect(collectedBy({ kind: "AREA", id: "a-net" })).toEqual([false, true]);
    const second = lines[1]?.key ?? "";
    expect(collectedBy({ kind: "ITEMS", keys: [second] })).toEqual([
      false,
      true,
    ]);
  });

  it("escribe la factura solo en las líneas que no la tienen", () => {
    const lines = [item(), item({ invoiceNumber: "F-1" })];
    const result = markCollected(
      lines,
      { kind: "ALL" },
      { collected: true, invoiceNumber: " F-9 " },
    );
    expect(result.lines.map((l) => l.invoiceNumber)).toEqual(["F-9", "F-1"]);
  });

  it("desmarca lo cobrado", () => {
    const lines = [item({ collected: true })];
    const result = markCollected(lines, { kind: "ALL" }, { collected: false });
    expect(result).toMatchObject({ touched: 1 });
    expect(result.lines[0]?.collected).toBe(false);
  });
});

describe("summarizeCollection", () => {
  it("cuenta ítems, cobrados y pendientes sin las notas", () => {
    const lines = [
      item({ collected: true }),
      item({ collected: true }),
      item(),
      blankLine("NOTA", null),
    ];
    expect(summarizeCollection(lines)).toEqual({
      items: 3,
      collected: 2,
      pending: 1,
      pct: 66,
    });
  });

  it("sin ítems, 0 %", () => {
    expect(summarizeCollection([])).toEqual({
      items: 0,
      collected: 0,
      pending: 0,
      pct: 0,
    });
  });
});
