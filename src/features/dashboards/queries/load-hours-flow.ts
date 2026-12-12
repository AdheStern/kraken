// src/features/dashboards/queries/load-hours-flow.ts
// Horas del periodo: movimientos de las bolsas de horas visibles (vendido, consumido ponderado, vencido), lo usado
// en contratos por vigencia y en cuántos tickets, tiempo real de los tickets cerrados y lo pendiente sin bolsa (AGENTS.md §2.4, §2.6, §6).
import { summarizeHoursFlow } from "@/domain/dashboards/hours-kpis";
import type { MovementTotals } from "@/domain/hours/summarize-bag";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionUser } from "@/server/authz/roles";
import { scopeHourBagQuery } from "@/server/authz/scope-hour-bag-query";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import type { TicketOrigin } from "../schemas/dashboard-filters";
import type { HoursFlowView } from "../types";

const MINUTE_MS = 60_000;

export type OpsFilters = {
  start: Date;
  end: Date;
  areaId: string | null;
  cityId: string | null;
  customerId: string | null;
  origin: TicketOrigin;
};

// POR QUÉ: un cliente elegido manda sobre el origen; sin él, el origen separa al cliente interno (2026-12-12).
export function customerFilter(
  filters: Partial<Pick<OpsFilters, "customerId" | "origin">>,
): { customerId?: string; customer?: { isInternal: boolean } } {
  const origin = filters.origin ?? "CLIENTES";
  if (filters.customerId) return { customerId: filters.customerId };
  if (origin === "TODOS") return {};
  return { customer: { isInternal: origin === "INTERNOS" } };
}

// REGLA: los CV de saldo inicial sí cuentan en los operativos (§6); por eso aquí no se excluyen.
export async function loadHoursFlow(
  user: SessionUser,
  filters: OpsFilters,
): Promise<HoursFlowView> {
  const inPeriod = { gte: filters.start, lt: filters.end };
  const tickets = ticketFilter(user, filters);
  const bags = (kind: "HORAS" | "VIGENCIA"): Prisma.HourBagWhereInput => ({
    AND: [
      scopeHourBagQuery(user),
      { kind },
      filters.areaId ? { areas: { some: { areaId: filters.areaId } } } : {},
      bagCityFilter(filters.cityId),
      customerFilter(filters),
    ],
  });
  const dated = datedInPeriod(inPeriod);
  const termCharges: Prisma.HourMovementWhereInput = {
    AND: [
      dated,
      { kind: { in: ["CONSUMO", "REVERSO"] }, bag: bags("VIGENCIA") },
    ],
  };
  const [movements, termUsed, termTickets, entries, pending] =
    await Promise.all([
      prisma.hourMovement.groupBy({
        by: ["kind"],
        where: { AND: [dated, { bag: bags("HORAS") }] },
        _sum: { minutes: true },
      }),
      prisma.hourMovement.aggregate({
        where: termCharges,
        _sum: { minutes: true },
      }),
      prisma.hourMovement.findMany({
        where: { AND: [termCharges, { kind: "CONSUMO" }] },
        distinct: ["ticketId"],
        select: { ticketId: true },
      }),
      prisma.timeEntry.findMany({
        where: {
          endedAt: { not: null },
          ticket: { AND: [tickets, { closedAt: inPeriod }] },
        },
        select: { startedAt: true, endedAt: true },
      }),
      prisma.pendingHours.aggregate({
        where: { status: "PENDIENTE", ticket: tickets },
        _sum: { insideMinutes: true, outsideMinutes: true },
      }),
    ]);
  const totals: MovementTotals = Object.fromEntries(
    movements.map((m) => [m.kind, m._sum.minutes ?? 0]),
  );
  const realMs = entries.reduce(
    (acc, e) => acc + ((e.endedAt?.getTime() ?? 0) - e.startedAt.getTime()),
    0,
  );
  return {
    ...summarizeHoursFlow(
      totals,
      Math.floor(realMs / MINUTE_MS),
      0 - (termUsed._sum.minutes ?? 0),
    ),
    termTickets: termTickets.length,
    pendingMinutes:
      (pending._sum.insideMinutes ?? 0) + (pending._sum.outsideMinutes ?? 0),
  };
}

// REGLA: un movimiento de un ticket cuenta en el periodo en que se cerró el ticket, como el tiempo real y el
// descuento del tablero de ingenieros; los demás (apertura, ajuste, vencimiento), por su fecha (§6).
// TRAMPA: la carga histórica registra sus consumos hoy, con el ticket cerrado en su fecha real.
export function datedInPeriod(inPeriod: {
  gte: Date;
  lt: Date;
}): Prisma.HourMovementWhereInput {
  return {
    OR: [
      { ticketId: null, createdAt: inPeriod },
      { ticket: { closedAt: inPeriod } },
    ],
  };
}

export function ticketFilter(
  user: SessionUser,
  filters: Pick<OpsFilters, "areaId" | "cityId"> &
    Partial<Pick<OpsFilters, "customerId" | "origin">>,
): Prisma.TicketWhereInput {
  return {
    AND: [
      scopeTicketQuery(user),
      filters.areaId ? { areas: { some: { areaId: filters.areaId } } } : {},
      filters.cityId ? { cityId: filters.cityId } : {},
      customerFilter(filters),
    ],
  };
}

// POR QUÉ: la bolsa no tiene ciudad propia; es la del CV que la vendió (§2.1, §2.4).
export function bagCityFilter(cityId: string | null): Prisma.HourBagWhereInput {
  return cityId ? { cvLine: { version: { cv: { cityId } } } } : {};
}
