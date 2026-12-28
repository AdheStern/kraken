// src/features/tickets/queries/get-ticket-origin-link.ts
// Enlace de «volver» de un ticket con el nombre de su origen. Un proyecto o incidente que el usuario no ve no
// se nombra: vuelve a /tickets (AGENTS.md regla 7).
import { scopeMajorIncidentQuery } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import { scopeProjectQuery } from "@/server/authz/scope-project-query";
import { prisma } from "@/server/db";
import { parseTicketOrigin } from "../ticket-origin";

export type TicketOriginLink = { href: string; label: string };

export async function getTicketOriginLink(
  user: SessionUser,
  raw: string | string[] | undefined,
): Promise<TicketOriginLink> {
  const { kind, id, href } = parseTicketOrigin(raw);
  if (kind === "project" && id) {
    const project = await prisma.project.findFirst({
      where: { AND: [scopeProjectQuery(user), { id }] },
      select: { name: true },
    });
    if (project) return { href, label: project.name };
  }
  if (kind === "incident" && id) {
    const incident = await prisma.majorIncident.findFirst({
      where: { AND: [scopeMajorIncidentQuery(user), { id }] },
      select: { number: true },
    });
    if (incident) return { href, label: `Incidente #${incident.number}` };
  }
  return { href: kind === "list" ? href : "/tickets", label: "Tickets" };
}
