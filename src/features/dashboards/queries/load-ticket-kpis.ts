// src/features/dashboards/queries/load-ticket-kpis.ts
// Indicadores de tickets del periodo: flujo (entrados, % resuelto, promedios de respuesta y resolución), SLA de los
// resueltos, abiertos por estado, mediana de resolución, registros tardíos, tiempo fuera de horario, satisfacción del
// cliente, tickets y SLA por cliente y causas de incumplimiento (AGENTS.md §2.6, §2.7, §2.11 y §6).
// Alcance de scopeTicketQuery.
import { toBusinessDate } from "@/domain/calendar/business-date";
import { slaBreachCauses } from "@/domain/dashboards/sla-breach-causes";
import { slaByCustomer } from "@/domain/dashboards/sla-by-customer";
import {
  summarizeTicketFlow,
  ticketFlowByCustomer,
} from "@/domain/dashboards/ticket-flow";
import {
  customerSatisfaction,
  lateEntriesPct,
  medianResolutionMinutes,
  outsideHoursShare,
  slaCompliance,
} from "@/domain/dashboards/ticket-kpis";
import type { SessionUser } from "@/server/authz/roles";
import { loadBusinessCalendar } from "@/server/calendar/load-business-calendar";
import { prisma } from "@/server/db";
import type { OperationsDashboard } from "../types";
import { loadFlowTickets } from "./load-flow-tickets";
import { type OpsFilters, ticketFilter } from "./load-hours-flow";

type TicketKpis = Pick<
  OperationsDashboard,
  | "ticketFlow"
  | "sla"
  | "slaByCustomer"
  | "slaBreachCauses"
  | "openTickets"
  | "medianResolutionMinutes"
  | "lateEntriesPct"
  | "outsideHoursPct"
  | "satisfaction"
>;

const OPEN = [
  "NUEVO",
  "ASIGNADO",
  "EN_PROGRESO",
  "EN_ESPERA_CLIENTE",
  "RESUELTO",
] as const;

export async function loadTicketKpis(
  user: SessionUser,
  filters: OpsFilters,
): Promise<TicketKpis> {
  const inPeriod = { gte: filters.start, lt: filters.end };
  const tickets = ticketFilter(user, filters);
  const [measurements, open, flowTickets, entries, answers, unanswered] =
    await Promise.all([
      prisma.slaMeasurement.findMany({
        where: { ticket: { AND: [tickets, { resolvedAt: inPeriod }] } },
        select: {
          kind: true,
          status: true,
          breachCause: true,
          ticket: {
            select: { customer: { select: { id: true, name: true } } },
          },
        },
      }),
      prisma.ticket.groupBy({
        by: ["status"],
        where: { AND: [tickets, { status: { in: [...OPEN] } }] },
        _count: { _all: true },
      }),
      loadFlowTickets(tickets, inPeriod),
      prisma.timeEntry.findMany({
        where: { endedAt: { not: null }, startedAt: inPeriod, ticket: tickets },
        select: {
          startedAt: true,
          endedAt: true,
          isLate: true,
          ticket: { select: { cityId: true } },
        },
      }),
      prisma.ticketConformity.findMany({
        where: { createdAt: inPeriod, ticket: tickets },
        select: { isSatisfied: true, rating: true },
      }),
      // REGLA: sin respuesta en el plazo, por la fecha de su resolución (§2.11, decisión 2026-12-09).
      prisma.ticket.count({
        where: {
          AND: [tickets, { conformity: "SIN_RESPUESTA", resolvedAt: inPeriod }],
        },
      }),
    ]);
  const period = { start: filters.start, end: filters.end };
  const of = (kind: "PRIMERA_RESPUESTA" | "RESOLUCION") =>
    slaCompliance(
      measurements.filter((m) => m.kind === kind).map((m) => m.status),
    );
  return {
    ticketFlow: summarizeTicketFlow(flowTickets, period),
    sla: {
      firstResponse: of("PRIMERA_RESPUESTA"),
      resolution: of("RESOLUCION"),
    },
    slaByCustomer: slaByCustomer(
      measurements.map((m) => ({
        customerId: m.ticket.customer.id,
        customerName: m.ticket.customer.name,
        kind: m.kind,
        status: m.status,
      })),
      ticketFlowByCustomer(flowTickets, period),
    ),
    slaBreachCauses: slaBreachCauses(
      measurements.map((m) => ({ status: m.status, cause: m.breachCause })),
    ),
    openTickets: OPEN.map((status) => ({
      status,
      count: open.find((g) => g.status === status)?._count._all ?? 0,
    })),
    medianResolutionMinutes: medianResolutionMinutes(
      flowTickets.flatMap((t) =>
        t.resolvedAt &&
        t.resolvedAt >= period.start &&
        t.resolvedAt < period.end
          ? [{ createdAt: t.createdAt, resolvedAt: t.resolvedAt }]
          : [],
      ),
    ),
    lateEntriesPct: lateEntriesPct(entries),
    outsideHoursPct: await outsidePct(entries, filters),
    satisfaction: customerSatisfaction(answers, unanswered),
  };
}

// TRAMPA: cada registro se parte con el calendario de la ciudad de su ticket, no la del ingeniero (§2.5).
async function outsidePct(
  entries: readonly {
    startedAt: Date;
    endedAt: Date | null;
    ticket: { cityId: string };
  }[],
  filters: OpsFilters,
): Promise<number | null> {
  const range = {
    from: toBusinessDate(filters.start),
    to: toBusinessDate(filters.end),
  };
  const cityIds = [...new Set(entries.map((e) => e.ticket.cityId))];
  const calendars = new Map(
    await Promise.all(
      cityIds.map(
        async (cityId) =>
          [cityId, await loadBusinessCalendar(prisma, cityId, range)] as const,
      ),
    ),
  );
  return outsideHoursShare(
    entries.flatMap((e) => {
      const calendar = calendars.get(e.ticket.cityId);
      return e.endedAt && calendar
        ? [{ start: e.startedAt, end: e.endedAt, calendar }]
        : [];
    }),
  ).outsidePct;
}
