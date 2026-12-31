// src/domain/tickets/resolution-start.test.ts
// Inicio de la medición de un ticket (AGENTS.md §6): el trabajo previo cargado cuenta desde su primer tramo.
import { describe, expect, it } from "vitest";
import { toResolutionStart } from "./resolution-start";

const createdAt = new Date("2026-12-08T12:30:00Z");
const worked = new Date("2026-12-16T18:00:00Z");

describe("toResolutionStart", () => {
  it("un histórico coordinado días antes cuenta desde su primer tramo", () => {
    expect(
      toResolutionStart({
        createdAt,
        firstResponseAt: worked,
        isHistorical: true,
      }),
    ).toBe(worked);
  });

  it("un ticket de Kraken cuenta desde su creación: la espera la vive el cliente", () => {
    expect(
      toResolutionStart({
        createdAt,
        firstResponseAt: worked,
        isHistorical: false,
      }),
    ).toBe(createdAt);
  });

  it("un histórico sin tramos, o con uno anterior a su apertura, cuenta desde su creación", () => {
    for (const firstResponseAt of [null, new Date("2026-12-01T12:00:00Z")])
      expect(
        toResolutionStart({ createdAt, firstResponseAt, isHistorical: true }),
      ).toBe(createdAt);
  });
});
