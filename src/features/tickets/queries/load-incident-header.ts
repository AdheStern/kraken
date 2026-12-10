// src/features/tickets/queries/load-incident-header.ts
// Cabecera y actualizaciones de un incidente mayor; quien llama pone el alcance en el filtro (regla 7).
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import type { MajorIncidentDetail } from "../incident-types";

type Header = Omit<
  MajorIncidentDetail,
  "canManage" | "ticketRows" | "hiddenTickets" | "preview"
>;

export async function loadIncidentHeader(
  where: Prisma.MajorIncidentWhereInput,
): Promise<Header | null> {
  const i = await prisma.majorIncident.findFirst({
    where,
    include: {
      technology: { select: { name: true } },
      areas: { select: { areaId: true, area: { select: { code: true } } } },
      createdBy: { select: { user: { select: { name: true } } } },
      resolvedBy: { select: { user: { select: { name: true } } } },
      updates: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { user: { select: { name: true } } } } },
      },
      _count: { select: { tickets: true } },
    },
  });
  if (!i) return null;
  return {
    id: i.id,
    number: i.number,
    title: i.title,
    status: i.status,
    priority: i.priority,
    publicDescription: i.publicDescription,
    internalNotes: i.internalNotes,
    technologyId: i.technologyId,
    technologyName: i.technology?.name ?? null,
    areaIds: i.areas.map((a) => a.areaId),
    areaCodes: i.areas.map((a) => a.area.code).sort(),
    tickets: i._count.tickets,
    createdAt: i.createdAt.toISOString(),
    createdByName: i.createdBy.user.name,
    resolvedAt: i.resolvedAt?.toISOString() ?? null,
    resolvedByName: i.resolvedBy?.user.name ?? null,
    resolutionSummary: i.resolutionSummary,
    updates: i.updates.map((u) => ({
      id: u.id,
      body: u.body,
      authorName: u.author.user.name,
      createdAt: u.createdAt.toISOString(),
    })),
  };
}
