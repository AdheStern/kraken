// src/features/tickets/queries/get-customer-service-summary.ts
// Servicio del mes para el Inicio del portal (AGENTS.md §2.11, §6): el flujo de tickets de la empresa (cuántos
// entraron, % resuelto, promedios de respuesta y resolución) y el cumplimiento de SLA de los resueltos en el mes, con
// las mismas definiciones que el tablero de operación y el informe mensual. Solo sus tickets (regla 7).
import { z } from "zod";
import type { Clock } from "@/domain/clock";
import {
  currentPeriodRef,
  type Period,
  type PeriodRef,
  resolvePeriod,
} from "@/domain/dashboards/period";
import {
  summarizeTicketFlow,
  type TicketFlow,
} from "@/domain/dashboards/ticket-flow";
import {
  type SlaReportSummary,
  summarizeSlaReport,
} from "@/domain/sla/customer-sla-report";
import { loadFlowTickets } from "@/features/dashboards/queries/load-flow-tickets";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import { prisma } from "@/server/db";

export type CustomerServiceSummary = {
  period: Period;
  previousMonth: string;
  nextMonth: string | null;
  flow: TicketFlow;
  sla: SlaReportSummary;
};

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

export async function getCustomerServiceSummary(
  user: SessionUser,
  monthParam: unknown,
  clock: Clock,
): Promise<CustomerServiceSummary> {
  const current = currentPeriodRef("MES", clock);
  const ref = toPeriodRef(monthParam, current);
  const period = resolvePeriod(ref);
  const scoped = scopeCustomerTicketQuery(user);
  const inPeriod = { gte: period.start, lt: period.end };
  const [flowTickets, resolved] = await Promise.all([
    loadFlowTickets(scoped, inPeriod),
    prisma.ticket.findMany({
      where: { AND: [scoped, { resolvedAt: inPeriod }] },
      select: { slaMeasurements: { select: { kind: true, status: true } } },
    }),
  ]);
  const clockOf = (t: (typeof resolved)[number], kind: string) =>
    t.slaMeasurements.find((m) => m.kind === kind)?.status ?? null;
  const isCurrent = ref.year === current.year && ref.index === current.index;
  return {
    period,
    previousMonth: shift(ref, -1),
    nextMonth: isCurrent ? null : shift(ref, 1),
    flow: summarizeTicketFlow(flowTickets, period),
    sla: summarizeSlaReport(
      resolved.map((t) => ({
        firstResponse: clockOf(t, "PRIMERA_RESPUESTA"),
        resolution: clockOf(t, "RESOLUCION"),
      })),
    ),
  };
}

// REGLA: sin meses futuros; un valor inválido o futuro muestra el mes en curso.
function toPeriodRef(raw: unknown, current: PeriodRef): PeriodRef {
  const parsed = monthSchema.safeParse(raw).data;
  if (!parsed) return current;
  const [year, index] = parsed.split("-").map(Number);
  const isFuture =
    year > current.year || (year === current.year && index > current.index);
  return isFuture ? current : { kind: "MES", year, index };
}

function shift(ref: PeriodRef, delta: number): string {
  const zeroBased = ref.year * 12 + ref.index - 1 + delta;
  const month = (zeroBased % 12) + 1;
  return `${Math.floor(zeroBased / 12)}-${String(month).padStart(2, "0")}`;
}
