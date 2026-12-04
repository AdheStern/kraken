// src/domain/assets/device-sync/defender-health.ts
// Estado de Microsoft Defender Antivirus que Intune reporta de un equipo y su semáforo en la ficha de TI y el
// tablero (AGENTS.md §2.12): rojo si la protección está apagada o hay una amenaza activa; ámbar si falta una acción
// o las firmas o el análisis están atrasados; verde si está activo y al día.

export const DEFENDER_ANTIVIRUS = "Microsoft Defender Antivirus";

export type DefenderStatus = {
  isProtectionEnabled: boolean | null;
  isRealTimeEnabled: boolean | null;
  // deviceState de Intune: clean, critical, fullScanPending, rebootPending, manualStepsPending, offlineScanPending.
  threatState: string | null;
  isSignatureOverdue: boolean | null;
  isQuickScanOverdue: boolean | null;
  signatureVersion: string | null;
  lastQuickScanAt: string | null;
  reportedAt: string | null;
};

export type DefenderTone = "ok" | "warn" | "bad";

export type DefenderHealth = { tone: DefenderTone; label: string };

const PENDING_ACTIONS: Record<string, string> = {
  fullScanPending: "Requiere un análisis completo",
  rebootPending: "Requiere reiniciar",
  manualStepsPending: "Requiere una acción manual",
  offlineScanPending: "Requiere un análisis sin conexión",
};

export function toDefenderHealth(status: DefenderStatus): DefenderHealth {
  if (status.isProtectionEnabled === false)
    return { tone: "bad", label: "Protección apagada" };
  if (status.isRealTimeEnabled === false)
    return { tone: "bad", label: "Tiempo real apagado" };
  if (status.threatState === "critical")
    return { tone: "bad", label: "Amenaza activa" };
  const pending = status.threatState && PENDING_ACTIONS[status.threatState];
  if (pending) return { tone: "warn", label: pending };
  if (status.isSignatureOverdue)
    return { tone: "warn", label: "Firmas atrasadas" };
  if (status.isQuickScanOverdue)
    return { tone: "warn", label: "Análisis atrasado" };
  return { tone: "ok", label: "Activo y al día" };
}
