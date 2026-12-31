// src/domain/sla/customer-wait.test.ts
// Uso de la espera del cliente (AGENTS.md §2.7, decisión 2026-12-12).
import { describe, expect, it } from "vitest";
import { toCustomerWait } from "./customer-wait";

const T0 = new Date("2026-10-19T13:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const base = {
  modality: "H24X7" as const,
  scheduledFor: null,
  targets: { firstResponseMinutes: 60, resolutionMinutes: 480 },
  calendar: { slots: [], holidays: new Set<string>() },
};

describe("toCustomerWait", () => {
  it("suma el tiempo en pausa y marca la pausa que empezó con la resolución en riesgo", () => {
    const wait = toCustomerWait(
      {
        ...base,
        events: [
          { to: "ASIGNADO", at: at(0) },
          { to: "EN_PROGRESO", at: at(10) },
          { to: "EN_ESPERA_CLIENTE", at: at(60) },
          { to: "EN_PROGRESO", at: at(120) },
          // 60 + 340 = 400 min de reloj: 83 % de 480, sobre el 75 % de aviso.
          { to: "EN_ESPERA_CLIENTE", at: at(460) },
          { to: "EN_PROGRESO", at: at(1900) },
          { to: "RESUELTO", at: at(1960) },
        ],
        resolvedAt: at(1960),
      },
      75,
    );
    expect(wait).toEqual({
      lifeMinutes: 1960,
      pausedMinutes: 60 + 1440,
      pauses: 2,
      latePauses: 1,
    });
  });

  it("la vida de un ticket programado empieza en su fecha", () => {
    const wait = toCustomerWait(
      {
        ...base,
        scheduledFor: at(1000),
        events: [
          { to: "ASIGNADO", at: at(0) },
          { to: "EN_PROGRESO", at: at(1010) },
          { to: "EN_ESPERA_CLIENTE", at: at(1050) },
          { to: "EN_PROGRESO", at: at(1080) },
        ],
        resolvedAt: at(1200),
      },
      75,
    );
    expect(wait).toEqual({
      lifeMinutes: 200,
      pausedMinutes: 30,
      pauses: 1,
      latePauses: 0,
    });
  });

  it("sin pausas no hay espera; lo posterior a la resolución no cuenta", () => {
    expect(
      toCustomerWait(
        {
          ...base,
          events: [
            { to: "EN_PROGRESO", at: at(0) },
            { to: "RESUELTO", at: at(90) },
            { to: "EN_ESPERA_CLIENTE", at: at(100) },
          ],
          resolvedAt: at(90),
        },
        75,
      ),
    ).toEqual({ lifeMinutes: 90, pausedMinutes: 0, pauses: 0, latePauses: 0 });
  });
});
