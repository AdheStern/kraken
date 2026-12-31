// src/server/sla/load-sla-input.ts
// Arma la entrada de computeSla de un ticket: historial de estados, primer comentario público del encargado,
// política vigente y calendario de su ciudad (AGENTS.md §2.7).
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { SlaInput } from "@/domain/sla/compute-sla";
import { resolveSlaPolicy } from "@/domain/sla/resolve-sla-policy";
import { loadBusinessCalendar } from "@/server/calendar/load-business-calendar";
import type { Tx } from "@/server/db";

// LIMITACIÓN: el calendario se carga hasta 60 días adelante de hoy o de la fecha programada; un vencimiento posterior ignora feriados lejanos.
const HORIZON_MS = 60 * 86_400_000;

export type SlaContext = {
  input: SlaInput;
  policyId: string;
  ticket: {
    id: string;
    code: string;
    title: string;
    ownerId: string | null;
    areaIds: string[];
  };
};

export async function loadSlaInput(
  tx: Tx,
  ticketId: string,
  now: Date,
): Promise<SlaContext | null> {
  const ticket = await tx.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    include: {
      areas: { select: { areaId: true } },
      statusEvents: {
        orderBy: { occurredAt: "asc" },
        select: { toStatus: true, occurredAt: true },
      },
    },
  });
  // POR QUÉ: el trabajo previo a Kraken se cargó después de ocurrir; su SLA no se puede medir (§2.6).
  if (ticket.isHistorical) return null;
  // REGLA: la propia de su cliente o la general; sin política activa para su modalidad y prioridad no se mide
  // SLA (§2.7). Un cambio de política alcanza a los tickets abiertos en su próximo recálculo.
  const policy = resolveSlaPolicy(
    await tx.slaPolicy.findMany({
      where: {
        modality: ticket.slaModality,
        priority: ticket.priority,
        OR: [{ customerId: ticket.customerId }, { customerId: null }],
      },
    }),
    ticket.customerId,
  );
  if (!policy || ticket.statusEvents.length === 0) return null;
  const comment = ticket.ownerId
    ? await tx.comment.findFirst({
        where: { ticketId, authorId: ticket.ownerId, isPublic: true },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      })
    : null;
  const calendar =
    ticket.slaModality === "H24X7"
      ? { slots: [], holidays: new Set<string>() }
      : await loadBusinessCalendar(tx, ticket.cityId, {
          from: toBusinessDate(ticket.createdAt),
          to: toBusinessDate(
            new Date(
              Math.max(now.getTime(), ticket.scheduledFor?.getTime() ?? 0) +
                HORIZON_MS,
            ),
          ),
        });
  return {
    policyId: policy.id,
    ticket: {
      id: ticket.id,
      code: ticket.code,
      title: ticket.title,
      ownerId: ticket.ownerId,
      areaIds: ticket.areas.map((a) => a.areaId),
    },
    input: {
      events: ticket.statusEvents.map((e) => ({
        to: e.toStatus,
        at: e.occurredAt,
      })),
      firstPublicCommentAt: comment?.createdAt ?? null,
      scheduledFor: ticket.scheduledFor,
      modality: ticket.slaModality,
      targets: policy,
      calendar,
      now,
    },
  };
}
