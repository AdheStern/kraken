// src/domain/assets/parse-asset-tag.ts
// Normaliza la etiqueta que TI escribe al corregir la de un activo (AGENTS.md §2.12): «dima-123», «DIMA-00123» o
// solo «123» quedan como DIMA-00123. Devuelve null si no tiene la forma DIMA-nnnnn.

const TAG = /^(?:DIMA-?)?0*(\d{1,7})$/;
const DIGITS = 5;

export function parseAssetTag(input: string): string | null {
  const match = input.trim().toUpperCase().replace(/\s+/g, "").match(TAG);
  if (!match) return null;
  const number = Number(match[1]);
  if (number === 0) return null;
  return `DIMA-${String(number).padStart(DIGITS, "0")}`;
}
