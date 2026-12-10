// src/features/tickets/queries/list-customer-incident-notices.ts
// Incidentes mayores activos que afectan a tickets de la empresa del portal: título y descripción públicos, la
// última actualización y solo sus propios tickets (AGENTS.md §2.11, decisión 2026-12-10). Nunca notas internas ni
// las otras empresas afectadas.
import type { SessionUser } from "@/server/authz/roles";
import { scopeCustomerTicketQuery } from "@/server/authz/scope-customer-ticket-query";
import { prisma } from "@/server/db";
import type { CustomerIncidentNotice } from "../incident-types";

export async function listCustomerIncidentNotices(
  user: SessionUser,
): Promise<CustomerIncidentNotice[]> {
  if (!user.customer) return [];
  // REGLA: el aviso nace de los tickets de su empresa (regla 7, §2.11); sin ticket enlazado no ve el incidente.
  const own = scopeCustomerTicketQuery(user);
  const incidents = await prisma.majorIncident.findMany({
    where: { status: "ACTIVO", tickets: { some: own } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      publicDescription: true,
      updates: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, createdAt: true },
      },
      tickets: {
        where: own,
        orderBy: { number: "asc" },
        select: { id: true, number: true, title: true },
      },
    },
  });
  return incidents.map(({ updates: [latest], ...incident }) => ({
    ...incident,
    latestUpdate: latest
      ? { body: latest.body, createdAt: latest.createdAt.toISOString() }
      : null,
  }));
}
