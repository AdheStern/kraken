// src/features/tickets/export/tickets-sheet.ts
// Hoja de Excel de la lista de tickets (AGENTS.md §5): una fila por ticket con su cliente, proyecto, áreas,
// prioridad, estado, encargado, SLA de resolución y fechas en hora de La Paz (ADR-15). Sin montos ni horas.
import type { SlaStatus } from "@/generated/prisma/enums";
import type { SheetSpec } from "@/server/dashboards/sheets-to-xlsx";
import type { TicketExportRow } from "../queries/list-tickets-for-export";
import { KIND_LABELS, PRIORITY_LABELS, STATUS_LABELS } from "../ticket-labels";

const SLA_LABELS: Record<SlaStatus, string> = {
  EN_CURSO: "En curso",
  PAUSADO: "En pausa",
  CUMPLIDO: "Cumplido",
  INCUMPLIDO: "Incumplido",
};

const dateTime = new Intl.DateTimeFormat("es-BO", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/La_Paz",
});

const toLocal = (iso: string | null) =>
  iso ? dateTime.format(new Date(iso)).replace(",", "") : null;

export function ticketsSheet(tickets: readonly TicketExportRow[]): SheetSpec {
  return {
    name: "Tickets",
    columns: [
      { header: "Número", key: "number", width: 10, format: "int" },
      { header: "Título", key: "title", width: 44 },
      { header: "Tipo", key: "kind", width: 12 },
      { header: "Cliente", key: "customer", width: 32 },
      { header: "Proyecto", key: "project", width: 28 },
      { header: "Ciudad", key: "city", width: 8 },
      { header: "Áreas", key: "areas", width: 20 },
      { header: "Prioridad", key: "priority", width: 11 },
      { header: "Estado", key: "status", width: 20 },
      { header: "Encargado", key: "owner", width: 26 },
      { header: "SLA de resolución", key: "sla", width: 16 },
      { header: "Creado", key: "created", width: 17 },
      { header: "Resuelto", key: "resolved", width: 17 },
      { header: "Cerrado", key: "closed", width: 17 },
      { header: "Actualizado", key: "updated", width: 17 },
    ],
    rows: tickets.map((t) => ({
      number: t.number,
      title: t.title,
      kind: KIND_LABELS[t.kind],
      customer: t.customerName,
      project: t.projectName,
      city: t.cityCode,
      areas: t.areaCodes.join(" / ") || null,
      priority: PRIORITY_LABELS[t.priority],
      status: STATUS_LABELS[t.status],
      owner: t.ownerName ?? "Sin encargado",
      sla: t.resolutionSla ? SLA_LABELS[t.resolutionSla] : null,
      created: toLocal(t.createdAt),
      resolved: toLocal(t.resolvedAt),
      closed: toLocal(t.closedAt),
      updated: toLocal(t.updatedAt),
    })),
  };
}
