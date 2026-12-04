// src/domain/assets/device-sync/to-os-name.ts
// Nombre del sistema operativo como lo conoce la gente (AGENTS.md §2.12): Intune y Entra reportan Windows 11 como
// «Windows» con versión «10.0.26300.9974»; la compilación dice si es 10 u 11.

// POR QUÉ: Windows 11 conserva el núcleo 10.0; su primera compilación es la 22000.
const FIRST_WINDOWS_11_BUILD = 22_000;
const WINDOWS_BUILD = /^10\.0\.(\d+)/;

// LIMITACIÓN: Graph no trae la versión comercial (24H2, 26H2); la versión queda como la compilación completa.
export function toOsName(
  operatingSystem: string | null,
  osVersion: string | null,
): string | null {
  if (!operatingSystem || !/^windows( 10| 11)?$/i.test(operatingSystem))
    return operatingSystem;
  const build = osVersion?.match(WINDOWS_BUILD)?.[1];
  if (!build) return operatingSystem;
  return Number(build) >= FIRST_WINDOWS_11_BUILD ? "Windows 11" : "Windows 10";
}
