// src/features/sales-control/billing-summary.ts
// Cobro de las líneas de un CV: cuántos ítems hay, cuántos están cobrados y cuántos faltan (AGENTS.md §2.1,
// decisión 2026-12-02). Cuenta los ítems y los subítems, cada uno por sí; las notas no llevan cobro.
import type { CvLineDraft } from "./schemas/cv-lines-schema";

export type CollectionSummary = {
  items: number;
  collected: number;
  pending: number;
  /** Porcentaje cobrado, entero de 0 a 100; 0 si no hay ítems. */
  pct: number;
};

export function summarizeCollection(
  lines: readonly Pick<CvLineDraft, "kind" | "collected">[],
): CollectionSummary {
  const items = lines.filter((line) => line.kind === "ITEM");
  const collected = items.filter((line) => line.collected).length;
  return {
    items: items.length,
    collected,
    pending: items.length - collected,
    // POR QUÉ: hacia abajo, para que el anillo no muestre 100 % mientras falte un ítem por cobrar.
    pct: items.length === 0 ? 0 : Math.floor((collected * 100) / items.length),
  };
}
