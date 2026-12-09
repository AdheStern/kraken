// src/server/tickets/notify-customer-resolved.ts
// Avisa a las cuentas del portal de la empresa que su ticket se resolvió y les pide su conformidad con su plazo
// (AGENTS.md §2.11, decisión 2026-12-09). Cerrar sigue siendo de DIMA (§2.6).
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { loadConformityWindow } from "./load-conformity-window";

type Resolution = { ticketId: string; actorId: string; now: Date };

export async function notifyCustomerResolved(
  tx: Tx,
  { ticketId, actorId, now }: Resolution,
): Promise<void> {
  const ticket = await tx.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: {
      number: true,
      title: true,
      customerId: true,
      cityId: true,
      status: true,
      conformity: true,
      resolvedAt: true,
      closedAt: true,
    },
  });
  const accounts = await tx.userProfile.findMany({
    where: {
      customerId: ticket.customerId,
      isActive: true,
      userId: { not: actorId },
      roles: { some: { role: { code: "CLIENTE" } } },
    },
    select: { userId: true },
  });
  if (accounts.length === 0) return;
  const { deadline } = await loadConformityWindow(tx, ticket, now);
  const until = deadline ? ` antes del ${toDayMonthYear(deadline)}` : "";
  await notify(tx, {
    event: "TICKET_RESUELTO_CLIENTE",
    userIds: accounts.map((a) => a.userId),
    title: `Tu ticket #${ticket.number} se resolvió`,
    body: `«${ticket.title}». Cuéntanos si quedaste conforme${until}: entra al ticket y califícalo.`,
    link: `/cliente/tickets/${ticketId}`,
  });
}

function toDayMonthYear(civilDate: string): string {
  return civilDate.split("-").reverse().join("/");
}
