// src/server/tickets/incidents/notify-incident-customers.ts
// Avisa a las cuentas del portal de las empresas afectadas por un incidente mayor que hay una actualización
// (AGENTS.md §2.11, decisión 2026-12-10). Solo el título público y el texto publicado: nunca notas internas ni las
// otras empresas afectadas.
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";

const MAX_BODY = 280;

export async function notifyIncidentCustomers(
  tx: Tx,
  incident: { title: string },
  customerIds: readonly string[],
  body: string,
): Promise<void> {
  if (customerIds.length === 0) return;
  const accounts = await tx.userProfile.findMany({
    where: {
      customerId: { in: [...customerIds] },
      isActive: true,
      roles: { some: { role: { code: "CLIENTE" } } },
    },
    select: { userId: true },
  });
  await notify(tx, {
    event: "INCIDENTE_MAYOR",
    userIds: accounts.map((a) => a.userId),
    title: `Novedades sobre «${incident.title}»`,
    body: body.length > MAX_BODY ? `${body.slice(0, MAX_BODY - 1)}…` : body,
    link: "/cliente",
  });
}
