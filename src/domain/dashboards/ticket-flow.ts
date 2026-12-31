// src/domain/dashboards/ticket-flow.ts
// Flujo de tickets de un periodo (AGENTS.md §6): cuántos entraron, qué % de ellos ya está resuelto y los promedios
// de primera respuesta y de resolución, en total y por cliente. Tiempo de calendario, no el reloj del SLA (§2.7).
import {
  type TimedTicket,
  toResolutionStart,
  toServiceStart,
} from "../tickets/resolution-start";
import { sharePct } from "./stats";

export type FlowTicket = TimedTicket & {
  customerId: string;
  customerName: string;
  status: string;
};

export type TicketFlow = {
  created: number;
  resolved: number;
  cancelled: number;
  resolutionPct: number | null;
  responded: number;
  avgFirstResponseMinutes: number | null;
  resolvedInPeriod: number;
  avgResolutionMinutes: number | null;
};

export type CustomerTicketFlow = {
  customerId: string;
  customerName: string;
  flow: TicketFlow;
};

type Period = { start: Date; end: Date };

const MINUTE_MS = 60_000;
const RESOLVED = new Set(["RESUELTO", "CERRADO"]);

// REGLA: el % de resolución es sobre los que entraron en el periodo, sin los cancelados; la respuesta y la
// resolución promedian lo que ocurrió en el periodo, como el SLA y la mediana de resolución (§2.7, §6). El
// trabajo previo cargado no tiene primera respuesta: su fecha es la del primer tramo. Uno programado se mide desde su fecha.
export function summarizeTicketFlow(
  tickets: readonly FlowTicket[],
  period: Period,
): TicketFlow {
  const created = tickets.filter((t) => within(t.createdAt, period));
  const cancelled = created.filter((t) => t.status === "CANCELADO").length;
  const resolved = created.filter((t) => RESOLVED.has(t.status)).length;
  const responses = tickets.flatMap((t) => {
    const at = t.isHistorical ? null : firstResponse(t);
    return at && within(at, period)
      ? [minutesBetween(toServiceStart(t), at)]
      : [];
  });
  const resolutions = tickets.flatMap((t) =>
    t.resolvedAt && within(t.resolvedAt, period)
      ? [minutesBetween(toResolutionStart(t), t.resolvedAt)]
      : [],
  );
  return {
    created: created.length,
    resolved,
    cancelled,
    resolutionPct: sharePct(resolved, created.length - cancelled),
    responded: responses.length,
    avgFirstResponseMinutes: average(responses),
    resolvedInPeriod: resolutions.length,
    avgResolutionMinutes: average(resolutions),
  };
}

export function ticketFlowByCustomer(
  tickets: readonly FlowTicket[],
  period: Period,
): CustomerTicketFlow[] {
  const byCustomer = new Map<string, FlowTicket[]>();
  for (const t of tickets)
    byCustomer.set(t.customerId, [...(byCustomer.get(t.customerId) ?? []), t]);
  return [...byCustomer.values()].map((list) => ({
    customerId: list[0].customerId,
    customerName: list[0].customerName,
    flow: summarizeTicketFlow(list, period),
  }));
}

// POR QUÉ: resolver sin pasar por EN_PROGRESO también responde al cliente (§2.7), y no deja primera_respuesta_en.
function firstResponse(t: FlowTicket): Date | null {
  if (!t.firstResponseAt) return t.resolvedAt;
  if (!t.resolvedAt) return t.firstResponseAt;
  return t.firstResponseAt < t.resolvedAt ? t.firstResponseAt : t.resolvedAt;
}

const within = (at: Date, { start, end }: Period) => at >= start && at < end;

const minutesBetween = (from: Date, to: Date) =>
  Math.max(0, Math.floor((to.getTime() - from.getTime()) / MINUTE_MS));

function average(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((s, v) => s + v, 0) / values.length);
}
