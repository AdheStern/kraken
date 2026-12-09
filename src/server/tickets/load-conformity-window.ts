// src/server/tickets/load-conformity-window.ts
// Carga el calendario de la ciudad del ticket y el plazo del parámetro para calcular su ventana de conformidad
// (AGENTS.md §2.11, decisión 2026-12-09). Una sola definición para el portal, el action y el job.
import { toBusinessDate } from "@/domain/calendar/business-date";
import {
  type ConformityStatus,
  type ConformityWindow,
  conformityWindow,
} from "@/domain/tickets/conformity-window";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import { loadBusinessCalendar } from "@/server/calendar/load-business-calendar";
import type { Tx } from "@/server/db";
import { getIntParameter } from "@/server/parameters";

export const CONFORMITY_DAYS_KEY = "tickets.conformidad_plazo_dias";
const DEFAULT_DAYS = 3;
// POR QUÉ: el plazo máximo del parámetro es 30 días hábiles; 90 corridos cubren fines de semana y feriados.
const CALENDAR_SPAN_MS = 90 * 86_400_000;

export type ConformityTicket = {
  cityId: string;
  status: TicketStatus;
  conformity: ConformityStatus | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
};

export async function loadConformityWindow(
  db: Pick<Tx, "city" | "holiday" | "parameter">,
  ticket: ConformityTicket,
  now: Date,
): Promise<ConformityWindow> {
  const from =
    ticket.status === "CERRADO" ? ticket.closedAt : ticket.resolvedAt;
  if (!from) return conformityWindow({ ...ticket, ...EMPTY, now });
  // TRAMPA: en secuencia, no con Promise.all: puede correr dentro de una transacción interactiva.
  const days = await getIntParameter(CONFORMITY_DAYS_KEY, DEFAULT_DAYS, db);
  const calendar = await loadBusinessCalendar(db, ticket.cityId, {
    from: toBusinessDate(from),
    to: toBusinessDate(new Date(from.getTime() + CALENDAR_SPAN_MS)),
  });
  return conformityWindow({ ...ticket, calendar, days, now });
}

const EMPTY = { calendar: { slots: [], holidays: new Set<string>() }, days: 0 };
