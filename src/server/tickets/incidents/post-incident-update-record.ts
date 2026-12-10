// src/server/tickets/incidents/post-incident-update-record.ts
// Publica una actualización del incidente mayor: queda en su historial inmutable, se replica como comentario
// público en cada ticket enlazado abierto y avisa a las cuentas del portal de esas empresas (AGENTS.md §2.6, §2.11).
import { type ActionResult, actionOk } from "@/lib/action-result";
import type { SessionUser } from "@/server/authz/roles";
import type { Tx } from "@/server/db";
import { lockManagedIncident } from "./lock-incident";
import { notifyIncidentCustomers } from "./notify-incident-customers";
import {
  type Replication,
  replicateIncidentComment,
} from "./replicate-incident-comment";

type Published = { updateId: string } & Omit<Replication, "customerIds">;

export async function postIncidentUpdateRecord(
  tx: Tx,
  user: SessionUser,
  { incidentId, body }: { incidentId: string; body: string },
  now: Date,
): Promise<ActionResult<Published>> {
  const incident = await lockManagedIncident(tx, user, incidentId);
  if (!incident.ok) return incident;
  const update = await tx.majorIncidentUpdate.create({
    data: { incidentId, authorId: user.id, body, createdAt: now },
    select: { id: true },
  });
  const { customerIds, ...replication } = await replicateIncidentComment(
    tx,
    user,
    incidentId,
    body,
    now,
  );
  await notifyIncidentCustomers(tx, incident.data, customerIds, body);
  return actionOk({ updateId: update.id, ...replication });
}
