// src/domain/tickets/conformity-window.ts
// Ventana en que la cuenta de un cliente responde su conformidad y plazo tras el que el ticket queda listo para
// cerrar sin respuesta (AGENTS.md §2.11, decisión 2026-12-09). Cerrar sigue siendo de DIMA (§2.6).
import type { BusinessCalendar } from "@/domain/calendar/business-calendar";
import { toBusinessDate } from "@/domain/calendar/business-date";
import { addBusinessDays } from "@/domain/calendar/business-days";
import type { TicketStatus } from "./ticket-state-machine";

export type ConformityStatus =
  | "PENDIENTE"
  | "CONFORME"
  | "NO_CONFORME"
  | "SIN_RESPUESTA";

export type ConformityWindowInput = {
  status: TicketStatus;
  conformity: ConformityStatus | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  calendar: BusinessCalendar;
  days: number;
  now: Date;
};

// deadline: último día civil (inclusive) de La Paz para responder; null si no aplica.
export type ConformityWindow = { canAnswer: boolean; deadline: string | null };

export function isAwaitingConformity(
  conformity: ConformityStatus | null,
): boolean {
  return conformity === "PENDIENTE" || conformity === "SIN_RESPUESTA";
}

export function conformityWindow(i: ConformityWindowInput): ConformityWindow {
  const awaiting = isAwaitingConformity(i.conformity);
  // POR QUÉ: con el ticket resuelto el cliente responde siempre; el plazo solo lo pasa a la cola de cierre.
  if (i.status === "RESUELTO")
    return {
      canAnswer: true,
      deadline: awaiting ? deadlineFrom(i.resolvedAt, i) : null,
    };
  if (i.status !== "CERRADO" || !awaiting)
    return { canAnswer: false, deadline: null };
  const deadline = deadlineFrom(i.closedAt, i);
  return {
    canAnswer: deadline !== null && !isPastDeadline(deadline, i.now),
    deadline,
  };
}

export function isPastDeadline(deadline: string, now: Date): boolean {
  return toBusinessDate(now) > deadline;
}

function deadlineFrom(
  from: Date | null,
  i: ConformityWindowInput,
): string | null {
  return from
    ? addBusinessDays(toBusinessDate(from), i.days, i.calendar)
    : null;
}
