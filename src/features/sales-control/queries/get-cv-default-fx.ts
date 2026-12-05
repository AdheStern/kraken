// src/features/sales-control/queries/get-cv-default-fx.ts
// TC que propone el alta de un CV: el oficial vigente hoy en fx.tipo_cambio o, sin ninguno, el de las plantillas.
// Nunca llama a la API: lee lo que guardó el job (AGENTS.md §2.2, ADR-09).
import { toBusinessDate } from "@/domain/calendar/business-date";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { findCurrentFxRate } from "@/server/fx/find-current-fx-rate";
import type { CvDefaultFx } from "../types";

// POR QUÉ: valores de las plantillas actuales (§2.2), solo si todavía no hay ningún TC cargado.
const TEMPLATE_FX: CvDefaultFx = {
  costFxRate: "6.97",
  saleFxRate: "6.96",
  effectiveOn: null,
};

export async function getCvDefaultFx(): Promise<CvDefaultFx> {
  const rate = await findCurrentFxRate(
    prisma,
    toBusinessDate(systemClock.now()),
  );
  if (!rate) return TEMPLATE_FX;
  // POR QUÉ: el costo se paga comprando dólares (venta del BCB) y la venta se cobra al de compra; desde el
  // régimen flexible (RD 142/2026) ambos son iguales. Siguen siendo editables: el TC del CV es manual (§2.2).
  return {
    costFxRate: toFxText(rate.sellRate),
    saleFxRate: toFxText(rate.buyRate),
    effectiveOn: rate.effectiveOn.toISOString().slice(0, 10),
  };
}

// REGLA: el TC se muestra con 2 decimales salvo que tenga más (AGENTS.md §15.4).
const toFxText = (rate: {
  decimalPlaces: () => number;
  toFixed: (dp: number) => string;
}) => rate.toFixed(Math.max(2, rate.decimalPlaces()));
