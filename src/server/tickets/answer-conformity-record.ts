// src/server/tickets/answer-conformity-record.ts
// La cuenta de un cliente responde si quedó conforme con la resolución de su ticket (§2.11, decisiones 2026-11-05 y
// 2026-12-09): conforme con nota 1–5 queda registrado; no conforme deja su comentario público y, con el ticket
// resuelto, lo vuelve a EN_PROGRESO, que reanuda el SLA (§2.7, §8). Tras el cierre responde dentro del plazo y un
// «no conforme» no reabre: cerrar y reabrir siguen siendo de DIMA (§2.6).
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import type { Tx } from "@/server/db";
import { applyStatusChange } from "./apply-status-change";
import { loadConformityWindow } from "./load-conformity-window";
import { lockTicket } from "./lock-ticket";
import { notifyCustomerActivity } from "./notify-customer-activity";

export type ConformityAnswer =
  | { ticketId: string; isSatisfied: true; rating: number }
  | { ticketId: string; isSatisfied: false; comment: string };

type AnsweredStatus = "RESUELTO" | "EN_PROGRESO" | "CERRADO";

export async function answerConformityRecord(
  tx: Tx,
  user: SessionUser,
  answer: ConformityAnswer,
  now: Date,
): Promise<ActionResult<{ status: AnsweredStatus }>> {
  if (!user.customer)
    return actionError("FORBIDDEN", "Solo el cliente responde su conformidad.");
  const ticket = await lockTicket(tx, answer.ticketId);
  const visible = await tx.ticket.findFirst({
    where: { AND: [scopeCustomerTicketQuery(user), { id: answer.ticketId }] },
    select: { conformity: true, resolvedAt: true, closedAt: true },
  });
  if (!ticket || !visible)
    return actionError(
      "NOT_FOUND",
      "El ticket ya no existe o no es de tu empresa.",
    );
  const window = await loadConformityWindow(tx, { ...ticket, ...visible }, now);
  if (!window.canAnswer)
    return actionError(
      "INVALID_STATE",
      ticket.status === "CERRADO"
        ? "El plazo para calificar este ticket terminó."
        : "El ticket ya no está resuelto. Recarga la página.",
    );
  const resolved = await tx.ticketStatusEvent.findFirst({
    where: { ticketId: ticket.id, toStatus: "RESUELTO" },
    orderBy: { occurredAt: "desc" },
    select: { id: true, conformity: { select: { id: true } } },
  });
  if (!resolved || resolved.conformity)
    return actionError("CONFLICT", "Ya respondiste por esta resolución.");
  await tx.ticketConformity.create({
    data: {
      ticketId: ticket.id,
      statusEventId: resolved.id,
      isSatisfied: answer.isSatisfied,
      rating: answer.isSatisfied ? answer.rating : null,
      comment: answer.isSatisfied ? null : answer.comment,
      authorId: user.id,
      createdAt: now,
    },
  });
  const closed = ticket.status === "CERRADO";
  if (answer.isSatisfied) {
    await setConformity(tx, ticket.id, "CONFORME");
    await notifyCustomerActivity(tx, user, ticket.id, {
      kind: "CONFORME",
      rating: answer.rating,
      closed,
    });
    return actionOk({ status: closed ? "CERRADO" : "RESUELTO" });
  }
  // REGLA: lo que escribe el cliente es público (§2.11); el motivo queda en la conversación del ticket.
  await tx.comment.create({
    data: {
      ticketId: ticket.id,
      authorId: user.id,
      body: answer.comment,
      isPublic: true,
      createdAt: now,
    },
  });
  if (closed) await setConformity(tx, ticket.id, "NO_CONFORME");
  else
    await applyStatusChange(tx, {
      ticketId: ticket.id,
      from: "RESUELTO",
      to: "EN_PROGRESO",
      actorId: user.id,
      now,
    });
  await notifyCustomerActivity(tx, user, ticket.id, {
    kind: "NO_CONFORME",
    closed,
  });
  return actionOk({ status: closed ? "CERRADO" : "EN_PROGRESO" });
}

async function setConformity(
  tx: Tx,
  ticketId: string,
  conformity: "CONFORME" | "NO_CONFORME",
): Promise<void> {
  await tx.ticket.update({ where: { id: ticketId }, data: { conformity } });
}
