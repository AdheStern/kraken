// src/domain/sales-control/installed-base.ts
// Base instalada del cliente: estado de la vigencia de cada línea vendida y los filtros de la pestaña «Equipos y
// licencias» (AGENTS.md §2.1 "Vigencia", decisión 2026-12-09).
import { daysUntil, RENEWAL_HORIZON_DAYS } from "../dashboards/renewals";

export type CoverageStatus =
  | "VIGENTE"
  | "POR_VENCER"
  | "VENCIDO"
  | "POR_INICIAR"
  | "SIN_VIGENCIA";

export const INSTALLED_BASE_FILTERS = [
  "todos",
  "vigentes",
  "30",
  "60",
  "90",
  "vencidos",
] as const;

export type InstalledBaseFilter = (typeof INSTALLED_BASE_FILTERS)[number];

export type CoverageState = { status: CoverageStatus; daysLeft: number | null };

// REGLA: fechas civiles "yyyy-MM-dd" de La Paz (regla 5); «por vencer» usa el mismo horizonte de 90 días que
// las renovaciones del tablero (§6), para que ambos cuenten lo mismo.
export function toCoverageState(
  today: string,
  start: string | null,
  end: string | null,
): CoverageState {
  if (!end) return { status: "SIN_VIGENCIA", daysLeft: null };
  const daysLeft = daysUntil(today, end);
  if (daysLeft < 0) return { status: "VENCIDO", daysLeft };
  if (start && start > today) return { status: "POR_INICIAR", daysLeft };
  return {
    status: daysLeft <= RENEWAL_HORIZON_DAYS ? "POR_VENCER" : "VIGENTE",
    daysLeft,
  };
}

// POR QUÉ: los tramos de 30, 60 y 90 días son acumulativos («vence en los próximos 60 días» incluye los de 30),
// a diferencia de los tramos excluyentes del tablero de renovaciones.
export function matchesCoverageFilter(
  state: CoverageState,
  filter: InstalledBaseFilter,
): boolean {
  if (filter === "todos") return true;
  if (filter === "vencidos") return state.status === "VENCIDO";
  if (state.daysLeft === null || state.daysLeft < 0) return false;
  if (filter === "vigentes") return true;
  return state.daysLeft <= Number(filter);
}

export function toInstalledBaseFilter(value: unknown): InstalledBaseFilter {
  return INSTALLED_BASE_FILTERS.find((f) => f === value) ?? "todos";
}
