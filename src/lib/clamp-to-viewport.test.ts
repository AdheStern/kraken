// src/lib/clamp-to-viewport.test.ts
// El globo del calendario de actividad no se sale de la ventana.
import { describe, expect, it } from "vitest";
import { clampToViewport } from "./clamp-to-viewport";

describe("clampToViewport", () => {
  it("deja el centro si cabe", () => {
    expect(clampToViewport(500, 100, 1000, 8)).toBe(500);
  });

  it("lo corre hacia adentro cerca de los bordes", () => {
    expect(clampToViewport(10, 100, 1000, 8)).toBe(58);
    expect(clampToViewport(990, 100, 1000, 8)).toBe(942);
  });

  it("si es más ancho que la ventana lo centra", () => {
    expect(clampToViewport(10, 900, 800, 8)).toBe(400);
  });
});
