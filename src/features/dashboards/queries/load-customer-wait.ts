// src/features/dashboards/queries/load-customer-wait.ts
// «Uso de la espera del cliente» del tablero operativo: los tickets resueltos en el periodo que midieron SLA, con su
// tiempo en pausa y sus pausas con la resolución en riesgo (AGENTS.md §2.7, §6, decisión 2026-12-12). Alcance de
// scopeTicketQuery.
import type { BusinessCalendar } from "@/domain/calendar/business-calendar";
import { toBusinessDate } from "@/domain/calendar/business-date";
import {
  summarizeCustomerWait,
  type WaitSummary,
} from "@/domain/dashboards/customer-wait-summary";
import { toCustomerWait } from "@/domain/sla/customer-wait";
import { getSlaAlertPct } from "@/features/sla/queries/to-sla-badges";
import type { SessionUser } from "@/server/authz/roles";
import { loadBusinessCalendar } from "@/server/calendar/load-business-calendar";
import { prisma } from "@/server/db";
import { type OpsFilters, ticketFilter } from "./load-hours-flow";

const ALWAYS: BusinessCalendar = { slots: [], holidays: new Set<string>() };

export async function loadCustomerWait(
  user: SessionUser,
  filters: OpsFilters,
): Promise<WaitSummary> {
  const [alertPct, tickets] = await Promise.all([
    getSlaAlertPct(),
    prisma.ticket.findMany({
      where: {
        AND: [
          ticketFilter(user, filters),
          {
            resolvedAt: { gte: filters.start, lt: filters.end },
            slaMeasurements: { some: { kind: "RESOLUCION" } },
          },
        ],
      },
      select: {
        cityId: true,
        createdAt: true,
        scheduledFor: true,
        resolvedAt: true,
        slaModality: true,
        customer: { select: { id: true, name: true } },
        owner: { select: { userId: true, user: { select: { name: true } } } },
        slaMeasurements: { select: { kind: true, targetMinutes: true } },
        statusEvents: { select: { toStatus: true, occurredAt: true } },
      },
    }),
  ]);
  const calendars = await loadCalendars(tickets, filters.end);
  return summarizeCustomerWait(
    tickets.flatMap((t) => {
      if (!t.resolvedAt) return [];
      const target = (kind: "PRIMERA_RESPUESTA" | "RESOLUCION") =>
        t.slaMeasurements.find((m) => m.kind === kind)?.targetMinutes ?? 0;
      const wait = toCustomerWait(
        {
          events: t.statusEvents.map((e) => ({
            to: e.toStatus,
            at: e.occurredAt,
          })),
          scheduledFor: t.scheduledFor,
          modality: t.slaModality,
          targets: {
            firstResponseMinutes: target("PRIMERA_RESPUESTA"),
            resolutionMinutes: target("RESOLUCION"),
          },
          calendar:
            t.slaModality === "H24X7"
              ? ALWAYS
              : (calendars.get(t.cityId) ?? ALWAYS),
          resolvedAt: t.resolvedAt,
        },
        alertPct,
      );
      const owner = t.owner
        ? { id: t.owner.userId, name: t.owner.user.name }
        : null;
      return [{ owner, customer: t.customer, wait }];
    }),
  );
}

// TRAMPA: cada ticket 8x5 se mide con el calendario de su ciudad, no la del ingeniero (§2.5).
async function loadCalendars(
  tickets: readonly { cityId: string; createdAt: Date; slaModality: string }[],
  end: Date,
): Promise<Map<string, BusinessCalendar>> {
  const office = tickets.filter((t) => t.slaModality === "H8X5");
  if (office.length === 0) return new Map();
  const from = toBusinessDate(
    new Date(Math.min(...office.map((t) => t.createdAt.getTime()))),
  );
  const range = { from, to: toBusinessDate(end) };
  const cityIds = [...new Set(office.map((t) => t.cityId))];
  return new Map(
    await Promise.all(
      cityIds.map(
        async (cityId) =>
          [cityId, await loadBusinessCalendar(prisma, cityId, range)] as const,
      ),
    ),
  );
}
