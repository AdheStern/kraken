// src/features/dashboards/queries/load-sla-watchlist.ts
// «SLA por vencer» del tablero operativo: foto de ahora de los tickets abiertos que cruzaron sla.alerta_pct y de los
// que ya incumplieron sin resolverse (AGENTS.md §2.7, §6, decisión 2026-12-12). Alcance de scopeTicketQuery.
import { toSlaWatchlist } from "@/domain/sla/sla-watchlist";
import {
  getSlaAlertPct,
  toSlaBadge,
} from "@/features/sla/queries/to-sla-badges";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import type { SlaWatchlistView, SlaWatchRow } from "../types";
import { type OpsFilters, ticketFilter } from "./load-hours-flow";

const TOP = 10;
const OPEN = ["NUEVO", "ASIGNADO", "EN_PROGRESO", "EN_ESPERA_CLIENTE"] as const;

export async function loadSlaWatchlist(
  user: SessionUser,
  filters: Pick<OpsFilters, "areaId" | "cityId">,
): Promise<SlaWatchlistView> {
  const [alertPct, clocks] = await Promise.all([
    getSlaAlertPct(),
    // TRAMPA: el umbral compara dos columnas; con los tickets abiertos de DIMA, filtrar en memoria es lo simple.
    prisma.slaMeasurement.findMany({
      where: {
        metAt: null,
        status: { in: ["EN_CURSO", "INCUMPLIDO"] },
        ticket: {
          AND: [ticketFilter(user, filters), { status: { in: [...OPEN] } }],
        },
      },
      select: {
        kind: true,
        status: true,
        elapsedMinutes: true,
        targetMinutes: true,
        dueAt: true,
        ticket: {
          select: {
            id: true,
            number: true,
            title: true,
            customer: { select: { name: true } },
            owner: { select: { user: { select: { name: true } } } },
          },
        },
      },
    }),
  ]);
  const list = toSlaWatchlist(clocks, alertPct);
  const toRow = (c: (typeof clocks)[number]): SlaWatchRow => ({
    ticketId: c.ticket.id,
    number: c.ticket.number,
    title: c.ticket.title,
    customerName: c.ticket.customer.name,
    ownerName: c.ticket.owner?.user.name ?? null,
    sla: toSlaBadge(c, alertPct),
  });
  return {
    dueSoon: {
      count: list.dueSoon.length,
      top: list.dueSoon.slice(0, TOP).map(toRow),
    },
    overdue: {
      count: list.overdue.length,
      top: list.overdue.slice(0, TOP).map(toRow),
    },
  };
}
