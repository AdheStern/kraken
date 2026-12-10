// src/features/dashboards/queries/load-attention-activity.ts
// Atenciones del último año de uno o varios ingenieros ya autorizados: por día de La Paz, totales y los clientes con
// más atenciones, estos solo de tickets que el usuario ve (scopeTicketQuery, regla 7). AGENTS.md §6, decisión
// 2026-12-10. Sin montos (regla 12).
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { Clock } from "@/domain/clock";
import { buildActivityWeeks } from "@/domain/dashboards/activity-calendar";
import {
  type AttentionDay,
  rankByAttentions,
  startOfBusinessDay,
  toAttentionDays,
  totalsByDay,
} from "@/domain/dashboards/daily-activity";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import type { AttentionActivity } from "../workload-types";

const WEEKS = 53;
const TOP_LIMIT = 5;

// TRAMPA: engineerIds ya debe venir de scopeEngineerQuery; aquí no se vuelve a filtrar quién se ve.
export async function loadAttentionActivity(
  user: SessionUser,
  engineerIds: readonly string[],
  clock: Clock,
): Promise<AttentionActivity> {
  const now = clock.now();
  const today = toBusinessDate(now);
  const first = buildActivityWeeks(new Map(), today, WEEKS)[0]?.[0]?.date;
  const window = { start: startOfBusinessDay(first ?? today), end: now };
  const rows = await prisma.timeEntry.findMany({
    where: {
      userId: { in: [...engineerIds] },
      endedAt: { gt: window.start },
      startedAt: { lt: window.end },
    },
    select: { userId: true, ticketId: true, startedAt: true, endedAt: true },
  });
  const days = toAttentionDays(
    rows.flatMap(({ startedAt, endedAt, ...e }) =>
      endedAt ? [{ ...e, start: startedAt, end: endedAt }] : [],
    ),
    window,
  );
  const totals = totalsByDay(days);
  const customers = await visibleCustomers(user, days);
  return {
    weeks: buildActivityWeeks(totals, today, WEEKS, engineerIds.length),
    totalAttentions: days.length,
    totalMinutes: days.reduce((sum, d) => sum + d.minutes, 0),
    activeDays: totals.size,
    busiestDay: busiest(totals),
    topCustomers: rankByAttentions(
      days.flatMap((d) => customers.get(d.ticketId) ?? []),
      TOP_LIMIT,
    ),
  };
}

function busiest(totals: Map<string, { attentions: number; minutes: number }>) {
  let best: AttentionActivity["busiestDay"] = null;
  for (const [date, t] of [...totals].sort(([a], [b]) => a.localeCompare(b)))
    if (!best || t.attentions > best.attentions) best = { date, ...t };
  return best;
}

// REGLA: el nombre de un cliente sale solo de un ticket que el usuario ve; lo demás no entra al ranking (regla 7).
async function visibleCustomers(
  user: SessionUser,
  days: readonly AttentionDay[],
): Promise<Map<string, { key: string; label: string }>> {
  const tickets = await prisma.ticket.findMany({
    where: {
      AND: [
        scopeTicketQuery(user),
        { id: { in: [...new Set(days.map((d) => d.ticketId))] } },
      ],
    },
    select: { id: true, customer: { select: { id: true, name: true } } },
  });
  return new Map(
    tickets.map((t) => [t.id, { key: t.customer.id, label: t.customer.name }]),
  );
}
