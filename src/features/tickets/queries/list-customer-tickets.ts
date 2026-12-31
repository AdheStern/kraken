// src/features/tickets/queries/list-customer-tickets.ts
// Tickets de la empresa de una cuenta del portal, los abiertos primero, con sus horas descontadas y si esperan
// su conformidad (§2.11, decisión 2026-12-09).
import { isAwaitingConformity } from "@/domain/tickets/conformity-window";
import { summarizeTicketWork } from "@/domain/tickets/summarize-ticket-work";
import type { Prisma } from "@/generated/prisma/client";
import type { SessionUser } from "@/server/authz/roles";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import { systemClock } from "@/server/clock";
import { prisma } from "@/server/db";
import { loadConformityWindow } from "@/server/tickets/load-conformity-window";
import type { CustomerTicketRow } from "../customer-portal-types";

const LIMIT = 300;

export const CUSTOMER_TICKET_SELECT = {
  id: true,
  code: true,
  title: true,
  status: true,
  priority: true,
  createdAt: true,
  scheduledFor: true,
  closedAt: true,
  owner: { select: { user: { select: { name: true } } } },
  hourMovements: {
    where: { kind: { in: ["CONSUMO", "REVERSO"] } },
    select: { bagId: true, minutes: true },
  },
} satisfies Prisma.TicketSelect;

export async function listCustomerTickets(
  user: SessionUser,
): Promise<CustomerTicketRow[]> {
  const tickets = await prisma.ticket.findMany({
    where: scopeCustomerTicketQuery(user),
    orderBy: [
      { closedAt: { sort: "desc", nulls: "first" } },
      { number: "desc" },
    ],
    take: LIMIT,
    select: {
      ...CUSTOMER_TICKET_SELECT,
      cityId: true,
      conformity: true,
      resolvedAt: true,
    },
  });
  const now = systemClock.now();
  const rows: CustomerTicketRow[] = [];
  for (const t of tickets) {
    // POR QUÉ: solo los que esperan respuesta cargan su calendario; son pocos frente al listado.
    const awaitsAnswer =
      isAwaitingConformity(t.conformity) &&
      (await loadConformityWindow(prisma, t, now)).canAnswer;
    rows.push({ ...toCustomerTicketRow(t), awaitsAnswer });
  }
  return rows;
}

type TicketRecord = {
  id: string;
  code: string;
  title: string;
  status: CustomerTicketRow["status"];
  priority: CustomerTicketRow["priority"];
  createdAt: Date;
  scheduledFor: Date | null;
  closedAt: Date | null;
  owner: { user: { name: string } } | null;
  hourMovements: { bagId: string; minutes: number }[];
};

// REGLA: las horas descontadas tienen una sola definición (summarizeTicketWork, §6).
export function toCustomerTicketRow(t: TicketRecord): CustomerTicketRow {
  return {
    id: t.id,
    code: t.code,
    title: t.title,
    status: t.status,
    priority: t.priority,
    ownerName: t.owner?.user.name ?? null,
    createdAt: t.createdAt.toISOString(),
    scheduledFor: t.scheduledFor?.toISOString() ?? null,
    closedAt: t.closedAt?.toISOString() ?? null,
    chargedMinutes: summarizeTicketWork([], t.hourMovements).chargedMinutes,
    awaitsAnswer: false,
  };
}
