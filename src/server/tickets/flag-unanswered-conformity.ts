// src/server/tickets/flag-unanswered-conformity.ts
// Job tickets.conformity-overdue: los tickets resueltos cuyo cliente no respondió su conformidad en el plazo pasan
// a SIN_RESPUESTA, listos para cerrar, y se avisa una vez a quienes cierran. Nunca cierra: cerrar descuenta horas y
// es de DIMA (AGENTS.md §2.6, §2.11, decisión 2026-12-09).
import { toBusinessDate } from "@/domain/calendar/business-date";
import type { Clock } from "@/domain/clock";
import { isPastDeadline } from "@/domain/tickets/conformity-window";
import type { PrismaClient } from "@/generated/prisma/client";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import { loadConformityWindow } from "./load-conformity-window";
import { closersOf } from "./notify-customer-activity";

export type FlagUnansweredResult = {
  flagged: number;
  notified: number;
  skipped?: "FERIADO";
};

type Overdue = { id: string; number: number; areaIds: string[] };

export const READY_TO_CLOSE_LINK =
  "/tickets?modo=lista&conformidad=listo&orden=actualizado&dir=asc";

export async function flagUnansweredConformity(
  db: PrismaClient,
  clock: Clock,
): Promise<FlagUnansweredResult> {
  const now = clock.now();
  // REGLA: como approvals.reminder, el cron excluye el fin de semana y aquí se salta el feriado nacional.
  const today = new Date(`${toBusinessDate(now)}T00:00:00Z`);
  const holiday = await db.holiday.findFirst({
    where: { date: today, cityId: null, isActive: true },
  });
  if (holiday) return { flagged: 0, notified: 0, skipped: "FERIADO" };
  const overdue = await findOverdue(db, now);
  if (overdue.length === 0) return { flagged: 0, notified: 0 };
  return db.$transaction((tx) => flagAndNotify(tx, overdue));
}

async function findOverdue(db: PrismaClient, now: Date): Promise<Overdue[]> {
  const tickets = await db.ticket.findMany({
    where: { status: "RESUELTO", conformity: "PENDIENTE" },
    select: {
      id: true,
      number: true,
      cityId: true,
      status: true,
      conformity: true,
      resolvedAt: true,
      closedAt: true,
      areas: { select: { areaId: true } },
    },
  });
  const overdue: Overdue[] = [];
  for (const t of tickets) {
    const { deadline } = await loadConformityWindow(db, t, now);
    if (deadline && isPastDeadline(deadline, now))
      overdue.push({
        id: t.id,
        number: t.number,
        areaIds: t.areas.map((a) => a.areaId),
      });
  }
  return overdue;
}

async function flagAndNotify(
  tx: Tx,
  overdue: readonly Overdue[],
): Promise<FlagUnansweredResult> {
  const byUser = new Map<string, number[]>();
  let flagged = 0;
  for (const t of overdue) {
    // POR QUÉ: el UPDATE condicionado reclama el aviso; si el cliente respondió entretanto, ya no está PENDIENTE.
    const claimed = await tx.ticket.updateMany({
      where: { id: t.id, status: "RESUELTO", conformity: "PENDIENTE" },
      data: { conformity: "SIN_RESPUESTA" },
    });
    if (claimed.count === 0) continue;
    flagged++;
    for (const userId of await closersOf(tx, t.areaIds))
      byUser.set(userId, [...(byUser.get(userId) ?? []), t.number]);
  }
  for (const [userId, numbers] of byUser)
    await notify(tx, {
      event: "TICKET_LISTO_PARA_CERRAR",
      userIds: [userId],
      title:
        numbers.length === 1
          ? `El ticket #${numbers[0]} está listo para cerrar`
          : `${numbers.length} tickets están listos para cerrar`,
      body: `El cliente no respondió su conformidad en el plazo (${numbers.map((n) => `#${n}`).join(", ")}). Revísalos y ciérralos; podrá calificar unos días después del cierre.`,
      link: READY_TO_CLOSE_LINK,
    });
  return { flagged, notified: byUser.size };
}
