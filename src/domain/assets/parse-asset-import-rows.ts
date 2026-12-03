// src/domain/assets/parse-asset-import-rows.ts
// Filas de la carga inicial de equipos pegadas desde Excel, validadas y normalizadas (AGENTS.md §2.12). La usan la
// pantalla (vista previa) y el servidor; los nombres de catálogo (tipo, ciudad, persona) los resuelve el servidor.
import { parseTsv } from "@/domain/sales-control/parse-tsv";

export const IMPORT_COLUMNS = [
  "Tipo de equipo",
  "Ciudad",
  "Marca",
  "Modelo",
  "Serial",
  "Nombre del equipo",
  "Sistema operativo",
  "En dominio",
  "Procesador",
  "RAM (GB)",
  "Discos (GB)",
  "Correo de quien lo tiene",
] as const;

export type AssetImportRow = {
  row: number;
  category: string;
  city: string;
  brand: string | null;
  model: string | null;
  serial: string | null;
  hostname: string | null;
  operatingSystem: string | null;
  isDomainJoined: boolean | null;
  cpu: string | null;
  ramGb: number[];
  diskGb: number[];
  custodianEmail: string | null;
};

export type AssetImportIssue = { row: number; message: string };

// POR QUÉ: la primera fila de la planilla suele ser el encabezado; se reconoce por «tipo».
export function parseAssetImportRows(text: string): {
  rows: AssetImportRow[];
  issues: AssetImportIssue[];
} {
  const cells = parseTsv(text);
  const start = /tipo/i.test(cells[0]?.[0] ?? "") ? 1 : 0;
  const rows: AssetImportRow[] = [];
  const issues: AssetImportIssue[] = [];
  for (const [index, line] of cells.slice(start).entries()) {
    if (line.every((cell) => cell.trim() === "")) continue;
    const row = index + start + 1;
    const problems: string[] = [];
    const parsed = toRow(row, line, problems);
    if (problems.length > 0) issues.push({ row, message: problems.join(" ") });
    else rows.push(parsed);
  }
  return { rows, issues };
}

function toRow(
  row: number,
  line: readonly string[],
  problems: string[],
): AssetImportRow {
  const text = (i: number) => line[i]?.trim() || null;
  const category = text(0);
  const city = text(1);
  if (!category) problems.push("Falta el tipo de equipo.");
  if (!city) problems.push("Falta la ciudad.");
  const email = text(11);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    problems.push(`«${email}» no es un correo.`);
  return {
    row,
    category: category ?? "",
    city: city ?? "",
    brand: text(2),
    model: text(3),
    serial: text(4),
    hostname: text(5),
    operatingSystem: text(6),
    isDomainJoined: toYesNo(text(7), problems),
    cpu: text(8),
    ramGb: toSizes(text(9), "RAM", problems),
    diskGb: toSizes(text(10), "Discos", problems),
    custodianEmail: email?.toLowerCase() ?? null,
  };
}

function toYesNo(value: string | null, problems: string[]): boolean | null {
  if (value === null) return null;
  const normal = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  if (["si", "s", "yes", "true", "1"].includes(normal)) return true;
  if (["no", "n", "false", "0"].includes(normal)) return false;
  problems.push(`En dominio: «${value}» debe ser sí o no.`);
  return null;
}

// «8+8», «8, 8» o «16 GB»: una capacidad por pieza, en GB enteros.
function toSizes(
  value: string | null,
  label: string,
  problems: string[],
): number[] {
  if (value === null) return [];
  const parts = value
    .split(/[+,;/]/)
    .map((p) => p.replace(/gb/i, "").trim())
    .filter(Boolean);
  const sizes = parts.map(Number);
  if (sizes.some((n) => !Number.isInteger(n) || n <= 0)) {
    problems.push(`${label}: «${value}» debe ser GB enteros, como 8+8.`);
    return [];
  }
  return sizes;
}
