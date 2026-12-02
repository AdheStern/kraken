// src/domain/assets/to-configuration-summary.ts
// Configuración de un equipo derivada de sus piezas instaladas: «i5-1135G7 · 16 GB · Disco 256 GB»
// (AGENTS.md §2.12: se deriva, nunca se escribe).

export type InstalledPiece = {
  typeCode: string;
  model: string | null;
  capacityGb: number | null;
};

const SEPARATOR = " · ";

export function toConfigurationSummary(
  pieces: readonly InstalledPiece[],
): string {
  const ofType = (code: string) => pieces.filter((p) => p.typeCode === code);
  const cpu = ofType("CPU")
    .map((p) => p.model?.trim())
    .filter((model): model is string => Boolean(model))
    .join(" + ");
  const ramGb = ofType("RAM").reduce((sum, p) => sum + (p.capacityGb ?? 0), 0);
  const disks = ofType("DISCO")
    .filter((p) => p.capacityGb)
    .map((p) => `Disco ${toSizeLabel(p.capacityGb ?? 0)}`)
    .join(" + ");
  return [cpu, ramGb > 0 ? toSizeLabel(ramGb) : "", disks]
    .filter(Boolean)
    .join(SEPARATOR);
}

// 1024 GB se muestra «1 TB»; lo que no es múltiplo exacto queda en GB.
export function toSizeLabel(capacityGb: number): string {
  return capacityGb >= 1024 && capacityGb % 1024 === 0
    ? `${capacityGb / 1024} TB`
    : `${capacityGb} GB`;
}
