// src/domain/assets/device-sync/defender-health.test.ts
// Semáforo de Microsoft Defender Antivirus según lo que reporta Intune (AGENTS.md §2.12).
import { describe, expect, it } from "vitest";
import { type DefenderStatus, toDefenderHealth } from "./defender-health";

const healthy: DefenderStatus = {
  isProtectionEnabled: true,
  isRealTimeEnabled: true,
  threatState: "clean",
  isSignatureOverdue: false,
  isQuickScanOverdue: false,
  signatureVersion: "1.463.592.0",
  lastQuickScanAt: "2026-12-04T06:50:46Z",
  reportedAt: "2026-12-04T08:18:02Z",
};
const health = (over: Partial<DefenderStatus>) =>
  toDefenderHealth({ ...healthy, ...over });

describe("toDefenderHealth", () => {
  it("activo, limpio y al día es verde", () => {
    expect(health({})).toEqual({ tone: "ok", label: "Activo y al día" });
  });

  it("protección o tiempo real apagados y una amenaza activa son rojo", () => {
    expect(health({ isProtectionEnabled: false }).tone).toBe("bad");
    expect(health({ isRealTimeEnabled: false }).label).toBe(
      "Tiempo real apagado",
    );
    expect(health({ threatState: "critical" }).label).toBe("Amenaza activa");
  });

  it("una acción pendiente, firmas o análisis atrasados son ámbar", () => {
    expect(health({ threatState: "rebootPending" })).toEqual({
      tone: "warn",
      label: "Requiere reiniciar",
    });
    expect(health({ isSignatureOverdue: true }).label).toBe("Firmas atrasadas");
    expect(health({ isQuickScanOverdue: true }).label).toBe(
      "Análisis atrasado",
    );
  });

  it("la protección apagada pesa más que lo atrasado", () => {
    expect(
      health({ isRealTimeEnabled: false, isSignatureOverdue: true }).tone,
    ).toBe("bad");
  });
});
