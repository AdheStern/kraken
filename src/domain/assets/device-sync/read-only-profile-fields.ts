// src/domain/assets/device-sync/read-only-profile-fields.ts
// Campos de la ficha de TI que trae el directorio y que, por eso, nadie edita a mano (AGENTS.md §2.12): con fuente
// Entra, nombre, sistema operativo, versión y dominio; con Intune, además el cifrado y el antivirus (Defender). Una
// ficha manual no bloquea nada.

export type ProfileSourceCode = "MANUAL" | "INTUNE" | "ENTRA";

export type ReadOnlyProfileField =
  | "hostname"
  | "operatingSystem"
  | "osVersion"
  | "isDomainJoined"
  | "isDiskEncrypted"
  | "antivirus";

const FROM_ENTRA: readonly ReadOnlyProfileField[] = [
  "hostname",
  "operatingSystem",
  "osVersion",
  "isDomainJoined",
];

// REGLA: Entra no sabe del cifrado ni del antivirus; solo Intune los reporta (§2.12).
export function toReadOnlyProfileFields(
  source: ProfileSourceCode,
): readonly ReadOnlyProfileField[] {
  if (source === "MANUAL") return [];
  if (source === "ENTRA") return FROM_ENTRA;
  return [...FROM_ENTRA, "isDiskEncrypted", "antivirus"];
}
