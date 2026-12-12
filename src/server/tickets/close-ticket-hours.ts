// src/server/tickets/close-ticket-hours.ts
// Cierra un ticket RESUELTO descontando sus horas de las bolsas por jerarquía, con lo que no alcance a
// pendiente sin bolsa (salvo en los del cliente interno), todo en la transacción recibida (AGENTS.md §2.6, §3 flujo
// de cierre, HORAS-01).
import { allocateTicketHours } from "@/domain/hours/allocate-ticket-hours";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import { findCityWithoutOfficeHours } from "@/server/calendar/find-city-without-office-hours";
import type { Tx } from "@/server/db";
import { postHourMovement } from "@/server/hours/post-hour-movement";
import { applyStatusChange } from "./apply-status-change";
import { hasActiveTimers } from "./has-active-timers";
import { isInternalCustomer } from "./is-internal-customer";
import { loadTicketAllocation } from "./load-ticket-allocation";
import { lockTicketForTransition } from "./lock-ticket-for-transition";
import { recordPendingHours } from "./record-pending-hours";

export type ClosedTicket = {
  chargedMinutes: number;
  pendingMinutes: number;
  waivedMinutes: number;
  consumptions: { bagId: string; minutes: number }[];
};

export async function closeTicketHours(
  tx: Tx,
  user: SessionUser,
  { ticketId }: { ticketId: string },
  now: Date,
): Promise<ActionResult<ClosedTicket>> {
  const locked = await lockTicketForTransition(
    tx,
    user,
    ticketId,
    "CERRADO",
    "Solo se cierra un ticket resuelto. Márcalo como resuelto primero.",
  );
  if (!locked.ok) return locked;
  const ticket = locked.data;
  if (await hasActiveTimers(tx, ticketId))
    return actionError(
      "INVALID_STATE",
      "Hay contadores activos o pausados en el ticket. Termínalos antes de cerrarlo.",
    );
  const cityName = await findCityWithoutOfficeHours(tx, ticket.cityId);
  if (cityName)
    return actionError(
      "INVALID_STATE",
      `${cityName} no tiene horario de oficina, así que no se puede ponderar el tiempo. Pide al administrador del sistema que le asigne uno en Administración → Calendario y vuelve a cerrar.`,
    );

  const input = await loadTicketAllocation(tx, ticket);
  const allocation = allocateTicketHours(
    input.intervals,
    input.bags,
    input.calendar,
    // POR QUÉ: un 0 cargado a mano en la base no debe impedir el cierre; equivale a no redondear.
    Math.max(1, input.roundingStepMinutes),
  );
  // REGLA: un CONSUMO por bolsa, con el redondeo incluido; las firmes ya tienen el suyo (§2.6 paso 4).
  const charged = allocation.consumptions.filter((c) => !c.isSettled);
  for (const { bagId, minutes } of charged)
    await postHourMovement(tx, {
      bagId,
      kind: "CONSUMO",
      minutes: 0 - minutes,
      actorId: user.id,
      ticketId,
      reason: `Cierre del ticket #${ticket.number}`,
    });
  const { insideMinutes, outsideMinutes } = allocation.pending;
  // REGLA: el trabajo interno de DIMA no se vende: no queda pendiente sin bolsa ni avisa (decisión 2026-12-12).
  const pendingMinutes = (await isInternalCustomer(tx, ticket.customerId))
    ? 0
    : insideMinutes + outsideMinutes;
  if (pendingMinutes > 0)
    await recordPendingHours(tx, ticket, allocation.pending, user.id);
  await applyStatusChange(tx, {
    ticketId,
    from: ticket.status,
    to: "CERRADO",
    actorId: user.id,
    now,
  });
  return actionOk({
    chargedMinutes: charged.reduce((sum, c) => sum + c.minutes, 0),
    pendingMinutes,
    waivedMinutes: allocation.waivedRoundingMinutes,
    consumptions: charged.map(({ bagId, minutes }) => ({ bagId, minutes })),
  });
}
