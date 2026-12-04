// src/features/tickets/queries/list-tickets-for-export.ts
// Tickets de la vista de lista para exportar a Excel: los mismos filtros y orden de la pantalla, sin paginar
// (AGENTS.md §5, regla 7). Sin horas ni bolsas: es el listado, no el detalle.
import type {
  SlaStatus,
  TicketKind,
  TicketPriority,
  TicketStatus,
} from "@/generated/prisma/enums";
import type { SessionUser } from "@/server/authz/roles";
import { scopeTicketQuery } from "@/server/authz/scope-ticket-query";
import { prisma } from "@/server/db";
import type { TicketListParams } from "../schemas/ticket-list-params";
import { toTicketOrderBy, toTicketWhere } from "./list-tickets-page";

// LIMITACIÓN: tope de seguridad; son cientos de tickets al año (AGENTS.md §3).
export const MAX_EXPORT_TICKETS = 5000;

export type TicketExportRow = {
  number: number;
  title: string;
  kind: TicketKind;
  status: TicketStatus;
  priority: TicketPriority;
  customerName: string;
  projectName: string | null;
  cityCode: string;
  areaCodes: string[];
  ownerName: string | null;
  resolutionSla: SlaStatus | null;
  createdAt: string;
  resolvedAt: string | null;
  closedAt: string | null;
  updatedAt: string;
};

export async function listTicketsForExport(
  user: SessionUser,
  params: TicketListParams,
  projectId?: string,
): Promise<TicketExportRow[]> {
  const records = await prisma.ticket.findMany({
    where: {
      AND: [scopeTicketQuery(user), toTicketWhere(user, params, projectId)],
    },
    orderBy: [toTicketOrderBy(params.sort), { number: "desc" }],
    take: MAX_EXPORT_TICKETS,
    select: {
      number: true,
      title: true,
      kind: true,
      status: true,
      priority: true,
      createdAt: true,
      resolvedAt: true,
      closedAt: true,
      updatedAt: true,
      customer: { select: { name: true } },
      project: { select: { name: true } },
      city: { select: { code: true } },
      areas: { select: { area: { select: { code: true } } } },
      owner: { select: { user: { select: { name: true } } } },
      slaMeasurements: {
        where: { kind: "RESOLUCION" },
        select: { status: true },
      },
    },
  });
  return records.map((r) => ({
    number: r.number,
    title: r.title,
    kind: r.kind,
    status: r.status,
    priority: r.priority,
    customerName: r.customer.name,
    projectName: r.project?.name ?? null,
    cityCode: r.city.code,
    areaCodes: r.areas.map((a) => a.area.code).sort(),
    ownerName: r.owner?.user.name ?? null,
    resolutionSla: r.slaMeasurements[0]?.status ?? null,
    createdAt: r.createdAt.toISOString(),
    resolvedAt: r.resolvedAt?.toISOString() ?? null,
    closedAt: r.closedAt?.toISOString() ?? null,
    updatedAt: r.updatedAt.toISOString(),
  }));
}
