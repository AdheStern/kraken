// src/domain/hours/coverage-diversions.test.ts
// Trabajo fuera de la vigencia de una bolsa (AGENTS.md §2.4, §2.6; caso VIGENCIA-01 §15.5).
import { describe, expect, it } from "vitest";
import type { AllocationBag } from "./allocate-ticket-hours";
import { findCoverageDiversions } from "./coverage-diversions";

const at = (iso: string) => new Date(`${iso}-04:00`);
// Ticket de HORAS-01: viernes 17:30–18:00 y 18:15–19:30, sábado 10:00–10:40.
const intervals = [
  { start: at("2026-10-16T17:30"), end: at("2026-10-16T18:00") },
  { start: at("2026-10-16T18:15"), end: at("2026-10-16T19:30") },
  { start: at("2026-10-17T10:00"), end: at("2026-10-17T10:40") },
];

function bag(patch: Partial<AllocationBag>): AllocationBag {
  return {
    bagId: "b",
    modality: "H8X5",
    availableMinutes: 600,
    acceptsWorkUntil: null,
    acceptsWorkFrom: null,
    isSettled: false,
    ...patch,
  };
}

describe("findCoverageDiversions", () => {
  it("sin vigencia no avisa nada", () => {
    expect(findCoverageDiversions(intervals, [bag({})])).toEqual([]);
  });

  it("VIGENCIA-01: el contrato desde el sábado no recibe el viernes", () => {
    const from = at("2026-10-17T00:00");
    expect(
      findCoverageDiversions(intervals, [bag({ acceptsWorkFrom: from })]),
    ).toEqual([{ bagId: "b", beforeStartMinutes: 105, afterEndMinutes: 0 }]);
  });

  it("parte un tramo que cruza el vencimiento", () => {
    const until = at("2026-10-16T19:00");
    expect(
      findCoverageDiversions(intervals, [bag({ acceptsWorkUntil: until })]),
    ).toEqual([{ bagId: "b", beforeStartMinutes: 0, afterEndMinutes: 70 }]);
  });

  it("lo firme de una reapertura no se avisa", () => {
    const until = at("2026-10-16T00:00");
    expect(
      findCoverageDiversions(intervals, [
        bag({ acceptsWorkUntil: until, isSettled: true }),
      ]),
    ).toEqual([]);
  });
});
