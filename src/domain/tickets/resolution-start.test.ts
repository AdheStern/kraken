// src/domain/tickets/resolution-start.test.ts
// Inicio de la medición de un ticket (AGENTS.md §2.6, §6): el trabajo previo cargado cuenta desde su primer tramo y
// uno programado, desde su fecha.
import { describe, expect, it } from "vitest";
import {
  type TimedTicket,
  toResolutionStart,
  toServiceStart,
} from "./resolution-start";

const createdAt = new Date("2026-12-08T12:30:00Z");
const worked = new Date("2026-12-16T18:00:00Z");
const ticket = (over: Partial<TimedTicket>): TimedTicket => ({
  createdAt,
  firstResponseAt: null,
  resolvedAt: null,
  scheduledFor: null,
  isHistorical: false,
  ...over,
});

describe("toResolutionStart", () => {
  it("un histórico coordinado días antes cuenta desde su primer tramo", () => {
    expect(
      toResolutionStart(
        ticket({ firstResponseAt: worked, isHistorical: true }),
      ),
    ).toBe(worked);
  });

  it("un ticket sin programar cuenta desde su creación: la espera la vive el cliente", () => {
    expect(toResolutionStart(ticket({ firstResponseAt: worked }))).toBe(
      createdAt,
    );
  });

  it("un histórico sin tramos, o con uno anterior a su apertura, cuenta desde su creación", () => {
    for (const firstResponseAt of [null, new Date("2026-12-01T12:00:00Z")])
      expect(
        toResolutionStart(ticket({ firstResponseAt, isHistorical: true })),
      ).toBe(createdAt);
  });

  it("uno programado cuenta desde su fecha, aunque se haya respondido antes al cliente", () => {
    const resolvedAt = new Date("2026-12-16T21:00:00Z");
    const firstResponseAt = new Date("2026-12-08T13:00:00Z");
    const programmed = ticket({
      scheduledFor: worked,
      firstResponseAt,
      resolvedAt,
    });
    expect(toResolutionStart(programmed)).toBe(worked);
    expect(toServiceStart(programmed)).toBe(worked);
  });

  it("si se resolvió antes de lo programado, cuenta desde que se empezó a atender", () => {
    const firstResponseAt = new Date("2026-12-15T14:00:00Z");
    const resolvedAt = new Date("2026-12-15T16:00:00Z");
    expect(
      toResolutionStart(
        ticket({ scheduledFor: worked, firstResponseAt, resolvedAt }),
      ),
    ).toBe(firstResponseAt);
  });

  it("una fecha anterior a la creación no adelanta el inicio", () => {
    const scheduledFor = new Date("2026-12-01T12:00:00Z");
    expect(toResolutionStart(ticket({ scheduledFor }))).toBe(createdAt);
  });
});
