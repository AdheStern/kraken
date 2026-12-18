// src/features/sales-control/line-limits.ts
// Topes de las columnas donde se guarda una línea del CV (AGENTS.md §0 regla 3: cantidad NUMERIC(14,2), montos
// NUMERIC(18,2), factor NUMERIC(8,2)). Pasarlos haría fallar todo el guardado en la base sin decir qué línea es.
import Decimal from "decimal.js";
import type { LinePricing } from "@/domain/pricing/compute-line-pricing";
import type { LineTotals } from "@/domain/pricing/compute-line-totals";
import type { CvLineDraft } from "./schemas/cv-lines-schema";

type LimitIssue = { field: keyof CvLineDraft; message: string };
type LimitedLine = {
  quantity: Decimal;
  unitCostUsd: Decimal;
  pricing: LinePricing;
  totals: LineTotals;
};

// POR QUÉ: NUMERIC(p,2) admite valores absolutos menores que 10^(p-2).
const QUANTITY_MAX = new Decimal(10).pow(12);
const AMOUNT_MAX = new Decimal(10).pow(16);
const FACTOR_MAX = new Decimal(10).pow(6);

const fits = (value: Decimal, max: Decimal) => value.abs().lessThan(max);

export function findLimitIssues(line: LimitedLine): LimitIssue[] {
  const issues: LimitIssue[] = [];
  if (!fits(line.quantity, QUANTITY_MAX))
    issues.push({
      field: "quantity",
      message:
        "La cantidad es demasiado grande. ¿Pegaste otro dato en esta columna?",
    });
  if (!fits(line.unitCostUsd, AMOUNT_MAX))
    issues.push({
      field: "unitCostUsd",
      message:
        "El costo es demasiado grande. ¿Pegaste otro dato en esta columna?",
    });
  if (!fits(line.pricing.unitSaleUsd, AMOUNT_MAX))
    issues.push({
      field: "unitSaleUsd",
      message:
        "El precio es demasiado grande. ¿Pegaste otro dato en esta columna?",
    });
  if (line.pricing.factor && !fits(line.pricing.factor, FACTOR_MAX))
    issues.push(
      line.pricing.pricingSource === "PRECIO"
        ? {
            field: "unitSaleUsd",
            message:
              "Con este costo el factor pasa de 999 999,99. Revisa el costo y el precio.",
          }
        : {
            field: "factor",
            message: "El factor no puede pasar de 999 999,99.",
          },
    );
  if (
    issues.length === 0 &&
    (!fits(line.totals.totalCostUsd, AMOUNT_MAX) ||
      !fits(line.totals.totalSaleUsd, AMOUNT_MAX))
  )
    issues.push({
      field: "quantity",
      message:
        "El total de la línea es demasiado grande. Revisa la cantidad y el precio.",
    });
  return issues;
}

// Para GROSS UP y RET DIMA, que se validan aparte como texto.
export function fitsAmount(text: string): boolean {
  const trimmed = text.trim();
  return trimmed === "" || fits(new Decimal(trimmed), AMOUNT_MAX);
}
