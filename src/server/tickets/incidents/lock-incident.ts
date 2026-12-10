// src/server/tickets/incidents/lock-incident.ts
// Bloquea un incidente mayor (SELECT … FOR UPDATE) y verifica que el usuario lo gestione y siga activo, antes de
// cualquier cambio sobre él (AGENTS.md §2.6, decisión 2026-12-10).
import type { TicketPriority } from "@/generated/prisma/enums";
import { type ActionResult, actionError, actionOk } from "@/lib/action-result";
import { canManageMajorIncident } from "@/server/authz/major-incident-permissions";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";

export type LockedIncident = {
  id: string;
  number: number;
  title: string;
  publicDescription: string;
  priority: TicketPriority;
  status: "ACTIVO" | "RESUELTO";
  areaIds: string[];
};

// TRAMPA: el incidente se bloquea antes que sus tickets; dos resoluciones a la vez se serializan y la segunda ve
// el incidente ya resuelto.
export async function lockIncident(
  tx: Tx,
  incidentId: string,
): Promise<LockedIncident | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    SELECT id::text AS id FROM tickets.incidente_mayor
    WHERE id = ${incidentId}::uuid
    FOR UPDATE`;
  if (rows.length === 0) return null;
  const incident = await tx.majorIncident.findUniqueOrThrow({
    where: { id: incidentId },
    select: {
      id: true,
      number: true,
      title: true,
      publicDescription: true,
      priority: true,
      status: true,
      areas: { select: { areaId: true } },
    },
  });
  const { areas, ...rest } = incident;
  return { ...rest, areaIds: areas.map((a) => a.areaId) };
}

export async function lockManagedIncident(
  tx: Tx,
  user: SessionUser,
  incidentId: string,
): Promise<ActionResult<LockedIncident>> {
  const incident = await lockIncident(tx, incidentId);
  if (!incident) return actionError("NOT_FOUND", "El incidente ya no existe.");
  if (!canManageMajorIncident(user, incident))
    return actionError(
      "FORBIDDEN",
      "Solo el coordinador o el gerente de un área del incidente y el GG lo gestionan.",
    );
  if (incident.status !== "ACTIVO")
    return actionError(
      "INVALID_STATE",
      "El incidente ya está resuelto; no admite cambios.",
    );
  return actionOk(incident);
}
