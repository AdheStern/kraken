// src/server/tickets/incidents/resolve-major-incident-record.ts
// Resuelve un incidente mayor: deja el resumen como comentario público en cada ticket enlazado abierto, lleva a
// RESUELTO los elegibles por el cambio de estado de siempre (historial, SLA, conformidad y avisos) y devuelve los
// omitidos con su motivo. Nunca cierra un ticket: cerrar es siempre de DIMA (AGENTS.md §2.6, §2.11, §8).
import {
  type IncidentSkipReason,
  planIncidentResolution,
} from "@/domain/tickets/plan-incident-resolution";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import { type ActionResult, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import { canManageTicket } from "@/server/authz/ticket-permissions";
import type { Tx } from "@/server/db";
import { applyStatusChange } from "../apply-status-change";
import { changeTicketStatusRecord } from "../change-ticket-status-record";
import { IncidentRollbackError } from "./incident-rollback-error";
import { lockManagedIncident } from "./lock-incident";
import { replicateIncidentComment } from "./replicate-incident-comment";

export type IncidentResolution = {
  resolved: number[];
  skipped: { number: number; reason: IncidentSkipReason }[];
};

export async function resolveMajorIncidentRecord(
  tx: Tx,
  user: SessionUser,
  { incidentId, summary }: { incidentId: string; summary: string },
  now: Date,
): Promise<ActionResult<IncidentResolution>> {
  const incident = await lockManagedIncident(tx, user, incidentId);
  if (!incident.ok) return incident;
  const tickets = await loadIncidentTickets(tx, incidentId);
  const plan = planIncidentResolution(
    tickets.map((t) => ({
      id: t.id,
      status: t.status,
      hasOwner: t.access.ownerId !== null,
      canManage: canManageTicket(user, t.access),
    })),
  );
  await replicateIncidentComment(tx, user, incidentId, summary, now);
  const numberOf = new Map(tickets.map((t) => [t.id, t.number]));
  const statusOf = new Map(tickets.map((t) => [t.id, t.status]));
  for (const { ticketId, path } of plan.resolve) {
    let from = statusOf.get(ticketId) as TicketStatus;
    for (const to of path) {
      await moveTicket(tx, user, { ticketId, from, to }, now);
      from = to;
    }
  }
  await tx.majorIncident.update({
    where: { id: incidentId },
    data: {
      status: "RESUELTO",
      resolvedById: user.id,
      resolvedAt: now,
      resolutionSummary: summary,
    },
  });
  return actionOk({
    resolved: plan.resolve.map((r) => numberOf.get(r.ticketId) as number),
    skipped: plan.skipped.map((s) => ({
      number: numberOf.get(s.ticketId) as number,
      reason: s.reason,
    })),
  });
}

export async function loadIncidentTickets(tx: Tx, incidentId: string) {
  const tickets = await tx.ticket.findMany({
    where: { majorIncidentId: incidentId },
    orderBy: { number: "asc" },
    select: {
      id: true,
      number: true,
      status: true,
      ownerId: true,
      customerId: true,
      areas: { select: { areaId: true } },
      subtasks: {
        where: { assigneeId: { not: null } },
        select: { assigneeId: true },
      },
    },
  });
  return tickets.map((t) => ({
    id: t.id,
    number: t.number,
    status: t.status as TicketStatus,
    access: {
      areaIds: t.areas.map((a) => a.areaId),
      ownerId: t.ownerId,
      customerId: t.customerId,
      subtaskAssigneeIds: t.subtasks.flatMap((s) =>
        s.assigneeId ? [s.assigneeId] : [],
      ),
    },
  }));
}

type Move = { ticketId: string; from: TicketStatus; to: TicketStatus };

// POR QUÉ: los pasos de trabajo van por changeTicketStatusRecord, que revalida permiso y transición; ASIGNADO (un
// ticket NUEVO con encargado) no tiene action propia y se registra con applyStatusChange, ya validado por el plan.
async function moveTicket(tx: Tx, user: SessionUser, move: Move, now: Date) {
  const { ticketId, to } = move;
  if (to === "ASIGNADO") {
    await applyStatusChange(tx, { ...move, actorId: user.id, now });
    return;
  }
  if (to !== "EN_PROGRESO" && to !== "RESUELTO")
    throw new IncidentRollbackError(
      "INVALID_STATE",
      "Resolver un incidente solo lleva sus tickets hasta RESUELTO.",
    );
  const result = await changeTicketStatusRecord(
    tx,
    user,
    { ticketId, to },
    now,
  );
  if (!result.ok)
    throw new IncidentRollbackError(result.error.code, result.error.message);
}
