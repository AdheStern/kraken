// src/server/tickets/set-ticket-schedule.ts
// Programa un ticket para una fecha, la cambia o la quita mientras no se haya empezado a atender, recalcula su SLA,
// que corre desde ella, y avisa al encargado (AGENTS.md §2.6, §2.7).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import { canCloseTicket } from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";
import { refreshTicketSla } from "@/server/sla/refresh-ticket-sla";
import { loadTicketAccess } from "./load-ticket-access";
import { lockTicket } from "./lock-ticket";
import { notifyTicketSchedule } from "./notify-ticket-schedule";

const MAX_AHEAD_MS = 366 * 86_400_000;

type Input = { ticketId: string; scheduledFor: Date | null };
type Change = { before: Date | null; after: Date | null };

export async function setTicketScheduleRecord(
  tx: Tx,
  user: SessionUser,
  { ticketId, scheduledFor }: Input,
  now: Date,
): Promise<ActionResult<Change>> {
  const ticket = await lockTicket(tx, ticketId);
  const access = await loadTicketAccess(tx, ticketId);
  if (!ticket || !access)
    return actionError("NOT_FOUND", "El ticket ya no existe.");
  // POR QUÉ: mueve el reloj del SLA; no la cambia el encargado, a quien ese SLA mide.
  if (!canCloseTicket(user, access))
    return actionError(
      "FORBIDDEN",
      "Solo el coordinador o el gerente de un área del ticket, o el GG, cambian la fecha programada.",
    );
  if (ticket.status !== "NUEVO" && ticket.status !== "ASIGNADO")
    return actionError(
      "INVALID_STATE",
      "El ticket ya se empezó a atender: su fecha programada no cambia.",
    );
  const issue = scheduleIssue(scheduledFor, now);
  if (issue) return actionError("VALIDATION", issue);
  const { scheduledFor: before, ...current } =
    await tx.ticket.findUniqueOrThrow({
      where: { id: ticketId },
      select: { scheduledFor: true, title: true, ownerId: true },
    });
  await tx.ticket.update({ where: { id: ticketId }, data: { scheduledFor } });
  // POR QUÉ: con una fecha futura el reloj vuelve a cero; sus avisos deben poder salir otra vez.
  if (scheduledFor)
    await tx.slaMeasurement.updateMany({
      where: { ticketId },
      data: { alertedAt: null, escalatedAt: null },
    });
  await refreshTicketSla(tx, ticketId, now);
  await notifyTicketSchedule(tx, {
    ticket: { ...ticket, ...current },
    before,
    after: scheduledFor,
    actor: user,
  });
  return actionOk({ before, after: scheduledFor });
}

export function scheduleIssue(
  scheduledFor: Date | null | undefined,
  now: Date,
): string | null {
  if (!scheduledFor) return null;
  if (scheduledFor <= now)
    return "La fecha programada debe ser posterior a este momento.";
  return scheduledFor.getTime() - now.getTime() > MAX_AHEAD_MS
    ? "Programa el ticket para dentro de un año como máximo."
    : null;
}
