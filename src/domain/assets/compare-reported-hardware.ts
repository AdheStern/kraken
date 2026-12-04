// src/domain/assets/compare-reported-hardware.ts
// Compara la RAM y el almacenamiento que Intune reporta de un equipo con sus piezas registradas (AGENTS.md §2.12):
// una diferencia delata un cambio de piezas que no se registró. Intune no identifica piezas: solo da totales.
import type { InstalledPiece } from "./to-configuration-summary";

export type ReportedHardware = {
  memoryMb: number | null;
  storageGb: number | null;
};

export type HardwareCheckStatus = "COINCIDE" | "NO_COINCIDE" | "SIN_PIEZAS";

export type HardwareCheck = {
  reportedGb: number;
  registeredGb: number;
  status: HardwareCheckStatus;
};

export type HardwareComparison = {
  memory: HardwareCheck | null;
  storage: HardwareCheck | null;
};

// [CONFIRMAR] Windows reserva memoria para el video integrado: 16 GB instalados se reportan como 15,7.
const MEMORY_TOLERANCE_GB = 1;
// [CONFIRMAR] El almacenamiento reportado es lo formateado (sin particiones de recuperación) y puede ser solo el
// disco del sistema: coincide si no supera la suma de los discos y no baja del 85 % del disco más chico.
const STORAGE_MAX_RATIO = 1.05;
const STORAGE_MIN_RATIO = 0.85;

export function compareReportedHardware(
  reported: ReportedHardware,
  pieces: readonly InstalledPiece[],
): HardwareComparison {
  const capacities = (code: string) =>
    pieces.filter((p) => p.typeCode === code).map((p) => p.capacityGb ?? 0);
  return {
    memory: checkMemory(reported.memoryMb, capacities("RAM")),
    storage: checkStorage(reported.storageGb, capacities("DISCO")),
  };
}

function checkMemory(
  memoryMb: number | null,
  ram: number[],
): HardwareCheck | null {
  if (!memoryMb) return null;
  const reportedGb = Math.round(memoryMb / 1024);
  const registeredGb = sum(ram);
  const matches = Math.abs(reportedGb - registeredGb) <= MEMORY_TOLERANCE_GB;
  return { reportedGb, registeredGb, status: toStatus(registeredGb, matches) };
}

function checkStorage(
  storageGb: number | null,
  disks: number[],
): HardwareCheck | null {
  if (!storageGb) return null;
  const registeredGb = sum(disks);
  const smallest = Math.min(...disks.filter((gb) => gb > 0));
  const matches =
    storageGb <= registeredGb * STORAGE_MAX_RATIO &&
    storageGb >= smallest * STORAGE_MIN_RATIO;
  return {
    reportedGb: storageGb,
    registeredGb,
    status: toStatus(registeredGb, matches),
  };
}

function toStatus(registeredGb: number, matches: boolean): HardwareCheckStatus {
  if (registeredGb === 0) return "SIN_PIEZAS";
  return matches ? "COINCIDE" : "NO_COINCIDE";
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
