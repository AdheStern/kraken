// src/server/sla/set-sla-breach-cause.ts
// Guarda, cambia o quita el motivo del incumplimiento de un SLA y lo audita (AGENTS.md §2.7, decisión 2026-12-12).
import type { SlaBreachCause, SlaKind } from "@/generated/prisma/enums";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { recordAudit } from "@/server/audit/record-audit";
import type { SessionUser } from "@/server/authz/roles";
import { canRecordSlaBreachCause } from "@/server/authz/sla-permissions";
import type { Tx } from "@/server/db";
import { loadTicketAccess } from "@/server/tickets/load-ticket-access";

export type SlaBreachCauseChange = {
  ticketId: string;
  kind: SlaKind;
  cause: SlaBreachCause | null;
  note: string | null;
};

export async function setSlaBreachCause(
  tx: Tx,
  user: SessionUser,
  change: SlaBreachCauseChange,
  now: Date,
): Promise<ActionResult<null>> {
  const access = await loadTicketAccess(tx, change.ticketId);
  if (!access || !canRecordSlaBreachCause(user, access))
    return actionError(
      "FORBIDDEN",
      "Solo quien gestiona el ticket indica por qué se incumplió el SLA.",
    );
  const measurement = await tx.slaMeasurement.findUnique({
    where: {
      ticketId_kind: { ticketId: change.ticketId, kind: change.kind },
    },
    select: { id: true, status: true, breachCause: true, breachNote: true },
  });
  if (!measurement) return actionError("NOT_FOUND", "El ticket no mide SLA.");
  if (measurement.status !== "INCUMPLIDO")
    return actionError(
      "INVALID_STATE",
      "Ese SLA no está incumplido; recarga el ticket.",
    );
  const note = change.cause ? change.note : null;
  await tx.slaMeasurement.update({
    where: { id: measurement.id },
    data: {
      breachCause: change.cause,
      breachNote: note,
      breachById: change.cause ? user.id : null,
      breachAt: change.cause ? now : null,
    },
  });
  await recordAudit(tx, {
    actorId: user.id,
    entity: "tickets.sla_medicion",
    entityId: measurement.id,
    action: "MOTIVO_INCUMPLIMIENTO",
    before: { cause: measurement.breachCause, note: measurement.breachNote },
    after: {
      cause: change.cause,
      note,
      ticketId: change.ticketId,
      kind: change.kind,
    },
  });
  return actionOk(null);
}
