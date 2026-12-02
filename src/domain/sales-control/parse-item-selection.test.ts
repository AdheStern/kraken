// src/domain/sales-control/parse-item-selection.test.ts
// Selección de ítems para cobrar (decisión 2026-12-02): números sueltos, rangos en el orden de la grilla con sus
// subítems, separadores y errores que dicen qué corregir.
import { describe, expect, it } from "vitest";
import { parseItemSelection } from "./parse-item-selection";

const LABELS = ["1", "1.1", "2", "3", "3.1", "4"];

describe("parseItemSelection", () => {
  it("números sueltos con coma, punto y coma o espacio", () => {
    expect(parseItemSelection("4, 2;1.1 3.1", LABELS)).toEqual({
      ok: true,
      labels: ["1.1", "2", "3.1", "4"],
    });
  });

  it("un rango incluye los subítems que caen entre sus extremos", () => {
    expect(parseItemSelection("1-3", LABELS)).toEqual({
      ok: true,
      labels: ["1", "1.1", "2", "3"],
    });
    expect(parseItemSelection("1.1-3.1", LABELS)).toEqual({
      ok: true,
      labels: ["1.1", "2", "3", "3.1"],
    });
  });

  it("rangos que se cruzan no repiten ítems", () => {
    expect(parseItemSelection("1-2, 2-3", LABELS)).toMatchObject({
      labels: ["1", "1.1", "2", "3"],
    });
  });

  it("dice qué corregir", () => {
    expect(parseItemSelection("", LABELS)).toEqual({
      ok: false,
      message: "Escribe los ítems, por ejemplo 1-3, 5.",
    });
    expect(parseItemSelection("9", LABELS)).toEqual({
      ok: false,
      message: "No hay un ítem 9.",
    });
    expect(parseItemSelection("3-1", LABELS)).toEqual({
      ok: false,
      message: "El rango 3-1 va al revés.",
    });
    expect(parseItemSelection("a, 1-2-3", LABELS)).toEqual({
      ok: false,
      message: "«a» no es un ítem ni un rango.",
    });
  });
});
