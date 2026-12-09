// src/server/notifications/notify.ts
// Notifica un evento a un grupo de usuarios: bandeja de la app y correo en el outbox, dentro de la
// transacción de la action (ADR-08). Los workers mail.dispatch y push.dispatch envían; aquí no se envía nada.
import type { Tx } from "@/server/db";
import type { NotificationEvent } from "./events";
import { PUSH_EVENTS } from "./push-events";

type Notice = {
  event: NotificationEvent;
  userIds: readonly string[];
  title: string;
  body: string;
  link: string;
};

const APP_URL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export async function notify(tx: Tx, notice: Notice): Promise<void> {
  const userIds = [...new Set(notice.userIds)];
  if (userIds.length === 0) return;
  const users = await tx.user.findMany({
    where: { id: { in: userIds }, profile: { isActive: true } },
    select: { id: true, email: true },
  });
  const pushUserIds = await subscribedUserIds(tx, notice.event, userIds);
  await tx.inboxItem.createMany({
    data: users.map((user) => ({
      userId: user.id,
      eventType: notice.event,
      title: notice.title,
      body: notice.body,
      link: notice.link,
      pushPending: pushUserIds.has(user.id),
    })),
  });
  await tx.outboxMessage.createMany({
    data: users.map((user) => ({
      eventType: notice.event,
      recipientEmail: user.email,
      subject: `Kraken · ${notice.title}`,
      bodyHtml: toEmailHtml(notice),
    })),
  });
}

// POR QUÉ: solo se marca a quien tiene un dispositivo suscrito; si no, la bandeja acumularía pendientes eternos.
async function subscribedUserIds(
  tx: Tx,
  event: NotificationEvent,
  userIds: string[],
): Promise<Set<string>> {
  if (!PUSH_EVENTS.has(event)) return new Set();
  const rows = await tx.pushSubscription.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true },
    distinct: ["userId"],
  });
  return new Set(rows.map((row) => row.userId));
}

function toEmailHtml({ title, body, link }: Notice): string {
  const href = new URL(link, APP_URL).toString();
  return [
    `<h2 style="font-family:Arial,sans-serif;color:#00469D">${escapeHtml(title)}</h2>`,
    `<p style="font-family:Arial,sans-serif">${escapeHtml(body)}</p>`,
    `<p><a href="${escapeHtml(href)}" style="font-family:Arial,sans-serif">Abrir en Kraken</a></p>`,
  ].join("");
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}
