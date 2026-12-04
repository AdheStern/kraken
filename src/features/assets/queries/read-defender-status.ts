// src/features/assets/queries/read-defender-status.ts
// Lee el estado de Defender guardado en activos.activo.estado_antivirus (AGENTS.md §2.12). Es JSON: lo que no
// tenga la forma esperada se trata como sin dato, nunca rompe la ficha ni el tablero.
import { z } from "zod";
import type { DefenderStatus } from "@/domain/assets/device-sync/defender-health";

const flag = z.boolean().nullable();
const text = z.string().nullable();

const defenderStatusSchema = z.object({
  isProtectionEnabled: flag,
  isRealTimeEnabled: flag,
  threatState: text,
  isSignatureOverdue: flag,
  isQuickScanOverdue: flag,
  signatureVersion: text,
  lastQuickScanAt: text,
  reportedAt: text,
});

export function readDefenderStatus(raw: unknown): DefenderStatus | null {
  const parsed = defenderStatusSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}
