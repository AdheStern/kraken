// src/features/sales-control/mark-collected.ts
// Cobro de varias líneas de una vez: todas, un lote, una tecnología, un proveedor, un área o los ítems elegidos por
// número (AGENTS.md §2.1, decisión 2026-12-02). Solo ítems ya guardados: el cobro se guarda sobre líneas que existen en la base.
import type { CvLineDraft } from "./schemas/cv-lines-schema";

export type CollectScope =
  | { kind: "ALL" }
  // groupKey null = líneas sin lote.
  | { kind: "GROUP"; groupKey: string | null }
  | { kind: "TECHNOLOGY" | "SUPPLIER" | "AREA"; id: string }
  // Claves de las líneas elegidas por su número de ítem («1-3, 5, 7.1»).
  | { kind: "ITEMS"; keys: readonly string[] };

type Mark = {
  collected: boolean;
  // Se escribe solo en las líneas sin N° de factura; vacío no toca ninguna.
  invoiceNumber?: string;
};

const FIELD = {
  TECHNOLOGY: "technologyId",
  SUPPLIER: "supplierId",
  AREA: "areaId",
} as const;

export function markCollected(
  lines: CvLineDraft[],
  scope: CollectScope,
  mark: Mark,
): { lines: CvLineDraft[]; touched: number } {
  const invoice = mark.invoiceNumber?.trim() ?? "";
  let touched = 0;
  const next = lines.map((line) => {
    if (line.kind !== "ITEM" || line.id === null || !inScope(line, scope))
      return line;
    const invoiceNumber =
      invoice && line.invoiceNumber === "" ? invoice : line.invoiceNumber;
    if (
      line.collected === mark.collected &&
      invoiceNumber === line.invoiceNumber
    )
      return line;
    touched += 1;
    return { ...line, collected: mark.collected, invoiceNumber };
  });
  return { lines: next, touched };
}

function inScope(line: CvLineDraft, scope: CollectScope): boolean {
  if (scope.kind === "ALL") return true;
  if (scope.kind === "GROUP") return line.groupKey === scope.groupKey;
  if (scope.kind === "ITEMS") return scope.keys.includes(line.key);
  return line[FIELD[scope.kind]] === scope.id;
}
