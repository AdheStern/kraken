// src/domain/hours/coverage-diversions.ts
// Minutos reales del ticket que una bolsa de su jerarquía no puede recibir por su vigencia: antes del inicio de un
// contrato o desde su vencimiento. Explica por qué ese trabajo pasa a la siguiente bolsa o queda sin bolsa
// (AGENTS.md §2.4, §2.6; caso VIGENCIA-01; M6 del informe de Aranda).
import type { TimeInterval } from "@/domain/calendar/split-by-business-hours";
import type { AllocationBag } from "./allocate-ticket-hours";

const MINUTE_MS = 60_000;

export type CoverageDiversion = {
  bagId: string;
  beforeStartMinutes: number;
  afterEndMinutes: number;
};

// POR QUÉ: mide sobre minutos reales y sin la jerarquía, porque el aviso explica la regla de vigencia; cuánto
// recibe cada bolsa lo sigue diciendo allocateTicketHours. Lo firme de una reapertura ya se cobró y no se avisa.
export function findCoverageDiversions(
  intervals: readonly TimeInterval[],
  bags: readonly AllocationBag[],
): CoverageDiversion[] {
  return bags
    .filter((bag) => !bag.isSettled)
    .map((bag) => ({
      bagId: bag.bagId,
      beforeStartMinutes: overlapMinutes(
        intervals,
        -Infinity,
        bag.acceptsWorkFrom?.getTime() ?? -Infinity,
      ),
      afterEndMinutes: overlapMinutes(
        intervals,
        bag.acceptsWorkUntil?.getTime() ?? Infinity,
        Infinity,
      ),
    }))
    .filter((d) => d.beforeStartMinutes > 0 || d.afterEndMinutes > 0);
}

function overlapMinutes(
  intervals: readonly TimeInterval[],
  from: number,
  to: number,
): number {
  const ms = intervals.reduce((sum, { start, end }) => {
    const overlap =
      Math.min(end.getTime(), to) - Math.max(start.getTime(), from);
    return sum + Math.max(0, overlap);
  }, 0);
  return Math.ceil(ms / MINUTE_MS);
}
