// src/features/dashboards/queries/get-weekly-load.ts
// Calendario de la semana: por ingeniero del alcance, los tickets en que registró tiempo cada día de lunes a domingo
// (La Paz) con las horas del día, y sus tickets abiertos a cargo y subtareas abiertas (AGENTS.md §6, decisión
// 2026-12-10). Ingenieros con scopeEngineerQuery y tickets con scopeTicketQuery (regla 7); sin montos (regla 12).
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { Clock } from "@/domain/clock";
import { toWeekStart, weekDays } from "@/domain/dashboards/activity-calendar";
import {
  type AttentionDay,
  startOfBusinessDay,
  toAttentionDays,
} from "@/domain/dashboards/daily-activity";
import { addDays } from "@/domain/dashboards/engineer-weekly";
import type { TicketStatus } from "@/generated/prisma/client";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import type { WeeklyLoad, WeekTicketChip } from "../workload-types";
import { loadScopedEngineers } from "./load-scoped-engineers";

const OPEN: TicketStatus[] = [
  "NUEVO",
  "ASIGNADO",
  "EN_PROGRESO",
  "EN_ESPERA_CLIENTE",
];

type Ticket = NonNullable<WeekTicketChip["ticket"]>;

export async function getWeeklyLoad(
  user: SessionUser,
  filters: { week?: string; areaId: string | null },
  clock: Clock = systemClock,
): Promise<WeeklyLoad> {
  const today = toBusinessDate(clock.now());
  const weekStart = toWeekStart(filters.week, today);
  const days = weekDays(weekStart);
  const engineers = await loadScopedEngineers(user, filters.areaId);
  const ids = engineers.map((e) => e.userId);
  const attentions = await loadWeekAttentions(ids, weekStart);
  const tickets = await visibleTickets(user, attentions);
  const { owned, subtasks } = await loadOpenWork(user, ids);
  const nextWeek = addDays(weekStart, 7);
  return {
    weekStart,
    today,
    days,
    previousWeek: addDays(weekStart, -7),
    nextWeek: nextWeek <= today ? nextWeek : null,
    rows: engineers.map(({ userId, name }) => {
      const mine = attentions.filter((a) => a.userId === userId);
      return {
        userId,
        name,
        days: days.map((date) => toDay(date, mine, tickets)),
        weekMinutes: mine.reduce((sum, a) => sum + a.minutes, 0),
        openOwnedTickets: owned.get(userId) ?? 0,
        openSubtasks: subtasks.get(userId) ?? 0,
      };
    }),
  };
}

async function loadWeekAttentions(ids: string[], weekStart: string) {
  const window = {
    start: startOfBusinessDay(weekStart),
    end: startOfBusinessDay(addDays(weekStart, 7)),
  };
  const rows = await prisma.timeEntry.findMany({
    where: {
      userId: { in: ids },
      endedAt: { gt: window.start },
      startedAt: { lt: window.end },
    },
    select: { userId: true, ticketId: true, startedAt: true, endedAt: true },
  });
  return toAttentionDays(
    rows.flatMap(({ startedAt, endedAt, ...e }) =>
      endedAt ? [{ ...e, start: startedAt, end: endedAt }] : [],
    ),
    window,
  );
}

// POR QUÉ: los tickets de más tiempo primero, para que los que se ven sin «+K más» sean los que pesaron.
function toDay(
  date: string,
  attentions: readonly AttentionDay[],
  tickets: Map<string, Ticket>,
) {
  const today = attentions
    .filter((a) => a.date === date)
    .sort(
      (a, b) => b.minutes - a.minutes || a.ticketId.localeCompare(b.ticketId),
    );
  return {
    date,
    minutes: today.reduce((sum, a) => sum + a.minutes, 0),
    tickets: today.map((a) => ({
      key: a.ticketId,
      ticket: tickets.get(a.ticketId) ?? null,
    })),
  };
}

async function visibleTickets(
  user: SessionUser,
  attentions: readonly AttentionDay[],
): Promise<Map<string, Ticket>> {
  const rows = await prisma.ticket.findMany({
    where: {
      AND: [
        scopeTicketQuery(user),
        { id: { in: [...new Set(attentions.map((a) => a.ticketId))] } },
      ],
    },
    select: { id: true, number: true, title: true },
  });
  return new Map(rows.map((t) => [t.id, t]));
}

// REGLA: solo cuenta tickets que el usuario ve (regla 7); un ticket de otra área no suma a la carga que muestra.
async function loadOpenWork(user: SessionUser, ids: string[]) {
  const visibleOpen = {
    AND: [scopeTicketQuery(user), { status: { in: OPEN } }],
  };
  const owned = await prisma.ticket.groupBy({
    by: ["ownerId"],
    where: { AND: [visibleOpen, { ownerId: { in: ids } }] },
    _count: { _all: true },
  });
  const subtasks = await prisma.subtask.groupBy({
    by: ["assigneeId"],
    where: {
      assigneeId: { in: ids },
      status: { in: ["PENDIENTE", "EN_PROGRESO"] },
      ticket: visibleOpen,
    },
    _count: { _all: true },
  });
  return {
    owned: new Map(owned.map((o) => [o.ownerId ?? "", o._count._all])),
    subtasks: new Map(subtasks.map((s) => [s.assigneeId ?? "", s._count._all])),
  };
}
