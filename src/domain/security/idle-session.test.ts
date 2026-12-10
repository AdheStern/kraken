// src/domain/security/idle-session.test.ts
// Cierre por inactividad (AGENTS.md §2.11; R5): aviso el último minuto y cierre al cumplirse el plazo.
import { describe, expect, it } from "vitest";
import { toIdleState } from "./idle-session";

const MIN = 60_000;

describe("toIdleState", () => {
  it("activa antes del último minuto", () => {
    expect(toIdleState(0, 13 * MIN, 15)).toEqual({ kind: "ACTIVA" });
  });

  it("avisa el último minuto con los segundos que quedan", () => {
    expect(toIdleState(0, 14 * MIN + 30_000, 15)).toEqual({
      kind: "AVISO",
      secondsLeft: 30,
    });
  });

  it("vence al cumplirse el plazo", () => {
    expect(toIdleState(0, 15 * MIN, 15)).toEqual({ kind: "VENCIDA" });
  });
});
