// src/server/tickets/notify-ticket-schedule.ts
// Avisa al encargado que cambió la fecha programada de su ticket, en la transacción del cambio (AGENTS.md §2.6,
// ADR-08). Fechas en hora de La Paz (regla 5).
import { formatInTimeZone } from "date-fns-tz";
import { BUSINESS_TIME_ZONE } from "@/domain/calendar/business-date";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";

type ScheduleChange = {
  ticket: { id: string; code: string; title: string; ownerId: string | null };
  before: Date | null;
  after: Date | null;
  actor: { id: string; name: string };
};

export async function notifyTicketSchedule(
  tx: Tx,
  { ticket, before, after, actor }: ScheduleChange,
): Promise<void> {
  const isSame = before?.getTime() === after?.getTime();
  if (!ticket.ownerId || ticket.ownerId === actor.id || isSame) return;
  await notify(tx, {
    event: "TICKET_PROGRAMADO",
    userIds: [ticket.ownerId],
    title: after
      ? `Ticket ${ticket.code}: programado para el ${formatSchedule(after)}`
      : `Ticket ${ticket.code}: ya no tiene fecha programada`,
    body: `${actor.name} cambió la fecha de «${ticket.title}». ${
      before ? `Antes: ${formatSchedule(before)}.` : "Antes no tenía fecha."
    }`,
    link: `/tickets/${ticket.id}`,
  });
}

export const formatSchedule = (at: Date) =>
  formatInTimeZone(at, BUSINESS_TIME_ZONE, "dd/MM/yyyy 'a las' HH:mm");
