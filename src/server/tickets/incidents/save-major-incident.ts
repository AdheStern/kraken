// src/server/tickets/incidents/save-major-incident.ts
// Alta y edición de un incidente mayor: título, descripción pública, notas internas, tecnología, áreas y prioridad.
// Se edita solo mientras está activo (AGENTS.md §2.6, decisión 2026-12-10).
import type { TicketPriority } from "@/generated/prisma/enums";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { canManageMajorIncident } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { lockManagedIncident } from "./lock-incident";

export type IncidentFields = {
  title: string;
  publicDescription: string;
  internalNotes: string | null;
  technologyId: string | null;
  areaIds: string[];
  priority: TicketPriority;
};

const FORBIDDEN =
  "Solo puedes crear incidentes en las áreas que coordinas o gerencias.";

export async function createMajorIncidentRecord(
  tx: Tx,
  user: SessionUser,
  input: IncidentFields,
  now: Date,
): Promise<ActionResult<{ incidentId: string; number: number }>> {
  if (!canManageMajorIncident(user, input))
    return actionError("FORBIDDEN", FORBIDDEN);
  const issue = await validateReferences(tx, input);
  if (issue) return actionError("VALIDATION", issue);
  const { areaIds, ...fields } = withoutBlankNotes(input);
  const incident = await tx.majorIncident.create({
    data: {
      ...fields,
      createdById: user.id,
      createdAt: now,
      areas: { create: [...new Set(areaIds)].map((areaId) => ({ areaId })) },
    },
    select: { id: true, number: true },
  });
  return actionOk({ incidentId: incident.id, number: incident.number });
}

export async function updateMajorIncidentRecord(
  tx: Tx,
  user: SessionUser,
  incidentId: string,
  input: IncidentFields,
): Promise<ActionResult<{ before: IncidentFields }>> {
  const locked = await lockManagedIncident(tx, user, incidentId);
  if (!locked.ok) return locked;
  // REGLA: no puede llevarse el incidente a áreas que no gestiona (§2.9).
  if (!canManageMajorIncident(user, input))
    return actionError("FORBIDDEN", FORBIDDEN);
  const issue = await validateReferences(tx, input);
  if (issue) return actionError("VALIDATION", issue);
  const before = await tx.majorIncident.findUniqueOrThrow({
    where: { id: incidentId },
    select: {
      title: true,
      publicDescription: true,
      internalNotes: true,
      technologyId: true,
      priority: true,
    },
  });
  const { areaIds, ...fields } = withoutBlankNotes(input);
  await tx.majorIncidentArea.deleteMany({ where: { incidentId } });
  await tx.majorIncident.update({
    where: { id: incidentId },
    data: {
      ...fields,
      areas: { create: [...new Set(areaIds)].map((areaId) => ({ areaId })) },
    },
  });
  return actionOk({ before: { ...before, areaIds: locked.data.areaIds } });
}

async function validateReferences(
  tx: Tx,
  input: IncidentFields,
): Promise<string | null> {
  const areas = await tx.area.count({
    where: { id: { in: input.areaIds }, isActive: true },
  });
  if (areas !== new Set(input.areaIds).size)
    return "Una de las áreas no existe o está dada de baja.";
  if (!input.technologyId) return null;
  const technology = await tx.technology.findFirst({
    where: { id: input.technologyId, isActive: true },
    select: { id: true },
  });
  return technology ? null : "La tecnología no existe o está dada de baja.";
}

function withoutBlankNotes(input: IncidentFields): IncidentFields {
  return { ...input, internalNotes: input.internalNotes || null };
}
