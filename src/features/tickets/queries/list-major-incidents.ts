// src/features/tickets/queries/list-major-incidents.ts
// Incidentes mayores que el usuario ve, los activos primero y los más recientes arriba (AGENTS.md §2.6, regla 7).
import { scopeMajorIncidentQuery } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { prisma } from "@/server/db";
import type { MajorIncidentListItem } from "../incident-types";

export async function listMajorIncidents(
  user: SessionUser,
): Promise<MajorIncidentListItem[]> {
  const incidents = await prisma.majorIncident.findMany({
    where: scopeMajorIncidentQuery(user),
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      priority: true,
      createdAt: true,
      resolvedAt: true,
      technology: { select: { name: true } },
      areas: { select: { area: { select: { code: true } } } },
      _count: { select: { tickets: true } },
    },
  });
  return incidents.map((i) => ({
    id: i.id,
    number: i.number,
    title: i.title,
    status: i.status,
    priority: i.priority,
    areaCodes: i.areas.map((a) => a.area.code).sort(),
    technologyName: i.technology?.name ?? null,
    tickets: i._count.tickets,
    createdAt: i.createdAt.toISOString(),
    resolvedAt: i.resolvedAt?.toISOString() ?? null,
  }));
}
