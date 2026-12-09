// src/server/tickets/notify-customer-activity.ts
// Avisa a DIMA cuando la cuenta de un cliente comenta, adjunta o responde su conformidad en su ticket (AGENTS.md
// §2.11): al encargado o, si el ticket aún no tiene, a los coordinadores de sus áreas. Un «no conforme» sobre un
// ticket cerrado va además a quienes cierran, que deciden si reabrirlo (decisión 2026-12-09).
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";

type Activity =
  | { kind: "COMENTARIO" }
  | { kind: "ADJUNTO"; fileName: string }
  | { kind: "CONFORME"; rating: number; closed: boolean }
  | { kind: "NO_CONFORME"; closed: boolean };

export async function notifyCustomerActivity(
  tx: Tx,
  user: SessionUser,
  ticketId: string,
  activity: Activity,
): Promise<void> {
  const ticket = await tx.ticket.findUnique({
    where: { id: ticketId },
    select: {
      number: true,
      title: true,
      ownerId: true,
      areas: { select: { areaId: true } },
    },
  });
  if (!ticket) return;
  const areaIds = ticket.areas.map((a) => a.areaId);
  if (activity.kind === "NO_CONFORME" && activity.closed) {
    const closers = await closersOf(tx, areaIds);
    await notify(tx, {
      event: "TICKET_CONFORMIDAD",
      userIds: [
        ...new Set([...closers, ...(ticket.ownerId ? [ticket.ownerId] : [])]),
      ],
      title: `El cliente no quedó conforme con el ticket cerrado #${ticket.number}`,
      body: `${user.name} explicó por qué en un comentario público de «${ticket.title}». Decide si reabrirlo; lo descontado queda firme.`,
      link: `/tickets/${ticketId}`,
    });
    return;
  }
  const userIds = ticket.ownerId
    ? [ticket.ownerId]
    : await coordinatorsOf(tx, areaIds);
  if (activity.kind === "CONFORME" || activity.kind === "NO_CONFORME") {
    const isSatisfied = activity.kind === "CONFORME";
    await notify(tx, {
      event: "TICKET_CONFORMIDAD",
      userIds,
      title: isSatisfied
        ? `El cliente quedó conforme con el ticket #${ticket.number} (${activity.rating} de 5)`
        : `El cliente no quedó conforme con el ticket #${ticket.number}`,
      body: isSatisfied
        ? `${user.name} calificó «${ticket.title}».${activity.closed ? "" : " Ya se puede cerrar."}`
        : `${user.name} explicó por qué en un comentario público; el ticket volvió a En progreso.`,
      link: `/tickets/${ticketId}`,
    });
    return;
  }
  const what =
    activity.kind === "COMENTARIO"
      ? "comentó"
      : `adjuntó «${activity.fileName}»`;
  await notify(tx, {
    event: "TICKET_ACTIVIDAD_CLIENTE",
    userIds,
    title: `El cliente ${what} en el ticket #${ticket.number}`,
    body: `${user.name} ${what} en «${ticket.title}». Revísalo y respóndele con un comentario público.`,
    link: `/tickets/${ticketId}`,
  });
}

async function coordinatorsOf(tx: Tx, areaIds: string[]): Promise<string[]> {
  return usersWithRole(tx, "COORDINADOR_SOPORTE", areaIds);
}

// REGLA: cierran el coordinador o el gerente de un área del ticket y el GG (§2.6, canCloseTicket); se avisa al
// primer grupo que tenga alguien activo.
export async function closersOf(tx: Tx, areaIds: string[]): Promise<string[]> {
  const coordinators = await coordinatorsOf(tx, areaIds);
  if (coordinators.length > 0) return coordinators;
  const managers = await usersWithRole(tx, "GERENTE_AREA", areaIds);
  if (managers.length > 0) return managers;
  return usersWithRole(tx, "GERENTE_GENERAL", null);
}

async function usersWithRole(
  tx: Tx,
  code: "COORDINADOR_SOPORTE" | "GERENTE_AREA" | "GERENTE_GENERAL",
  areaIds: string[] | null,
): Promise<string[]> {
  const roles = await tx.userRole.findMany({
    where: {
      role: { code },
      ...(areaIds && { areaId: { in: areaIds } }),
      user: { isActive: true },
    },
    select: { userId: true },
  });
  return [...new Set(roles.map((r) => r.userId))];
}
