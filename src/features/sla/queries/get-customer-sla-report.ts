// src/features/sla/queries/get-customer-sla-report.ts
// Informe mensual de SLA de un cliente (AGENTS.md §2.7, decisión 2026-12-12): sus tickets resueltos en el mes con cada
// SLA (objetivo, transcurrido y estado), el motivo de un incumplimiento y el tiempo en espera del cliente. Solo los
// tickets que quien descarga ve (regla 7); sin montos ni horas.
import { type Period, resolvePeriod } from "@/domain/dashboards/period";
import { toCustomerWait } from "@/domain/sla/customer-wait";
import type {
  SlaBreachCause,
  SlaKind,
  SlaStatus,
  TicketPriority,
} from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";

export type SlaReportClock = {
  targetMinutes: number;
  elapsedMinutes: number;
  status: SlaStatus;
  breachCause: SlaBreachCause | null;
  breachNote: string | null;
};

export type SlaReportRow = {
  code: string;
  title: string;
  priority: TicketPriority;
  modality: "H8X5" | "H24X7";
  ownerName: string | null;
  createdAt: Date;
  scheduledFor: Date | null;
  resolvedAt: Date;
  firstResponse: SlaReportClock | null;
  resolution: SlaReportClock | null;
  waitMinutes: number;
};

export type CustomerSlaReport = {
  customerName: string;
  period: Period;
  rows: SlaReportRow[];
};

// POR QUÉ: el tiempo en espera es de calendario; no depende del horario de la ciudad.
const NO_CALENDAR = { slots: [], holidays: new Set<string>() };

export async function getCustomerSlaReport(
  user: SessionUser,
  customerId: string,
  month: { year: number; month: number },
): Promise<CustomerSlaReport | null> {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { name: true },
  });
  if (!customer) return null;
  const period = resolvePeriod({
    kind: "MES",
    year: month.year,
    index: month.month,
  });
  const tickets = await prisma.ticket.findMany({
    where: {
      AND: [
        scopeTicketQuery(user),
        { customerId, resolvedAt: { gte: period.start, lt: period.end } },
      ],
    },
    orderBy: { number: "asc" },
    select: {
      code: true,
      title: true,
      priority: true,
      slaModality: true,
      createdAt: true,
      scheduledFor: true,
      resolvedAt: true,
      owner: { select: { user: { select: { name: true } } } },
      statusEvents: { select: { toStatus: true, occurredAt: true } },
      slaMeasurements: {
        select: {
          kind: true,
          targetMinutes: true,
          elapsedMinutes: true,
          status: true,
          breachCause: true,
          breachNote: true,
        },
      },
    },
  });
  return {
    customerName: customer.name,
    period,
    rows: tickets.flatMap((t) => {
      if (!t.resolvedAt) return [];
      const clock = (kind: SlaKind): SlaReportClock | null => {
        const m = t.slaMeasurements.find((x) => x.kind === kind);
        return m ? { ...m } : null;
      };
      const wait = toCustomerWait(
        {
          events: t.statusEvents.map((e) => ({
            to: e.toStatus,
            at: e.occurredAt,
          })),
          scheduledFor: t.scheduledFor,
          modality: t.slaModality,
          targets: { firstResponseMinutes: 1, resolutionMinutes: 1 },
          calendar: NO_CALENDAR,
          resolvedAt: t.resolvedAt,
        },
        100,
      );
      return [
        {
          code: t.code,
          title: t.title,
          priority: t.priority,
          modality: t.slaModality,
          ownerName: t.owner?.user.name ?? null,
          createdAt: t.createdAt,
          scheduledFor: t.scheduledFor,
          resolvedAt: t.resolvedAt,
          firstResponse: clock("PRIMERA_RESPUESTA"),
          resolution: clock("RESOLUCION"),
          waitMinutes: wait.pausedMinutes,
        },
      ];
    }),
  };
}
