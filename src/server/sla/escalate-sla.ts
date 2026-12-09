// src/server/sla/escalate-sla.ts
// Escala a la gerencia un ticket que consumió sla.escalar_pct de su SLA sin cumplirlo, una sola vez por medición:
// avisa a los gerentes de las áreas del ticket y, si no hay ninguno activo, al GG (AGENTS.md §2.7; decisión
// 2026-12-09).
import type { SlaClock } from "@/domain/sla/compute-sla";
import type { Tx } from "@/server/db";
import { notify } from "@/server/notifications/notify";
import type { SlaContext } from "./load-sla-input";

const KIND_TEXT = {
  PRIMERA_RESPUESTA: "primera respuesta",
  RESOLUCION: "resolución",
} as const;

export async function escalateSla(
  tx: Tx,
  context: SlaContext,
  clock: SlaClock,
  measurementId: string,
  now: Date,
): Promise<void> {
  await tx.slaMeasurement.update({
    where: { id: measurementId },
    data: { escalatedAt: now },
  });
  const { ticket } = context;
  const userIds = await escalationRecipients(tx, ticket.areaIds);
  await notify(tx, {
    event: "SLA_ESCALADO",
    userIds,
    title: `Ticket #${ticket.number}: ${clock.status === "INCUMPLIDO" ? "incumplió" : `va al ${clock.pct}% de`} su SLA de ${KIND_TEXT[clock.kind]}`,
    body: `«${ticket.title}». Revísalo con su encargado y su coordinador.`,
    link: `/tickets/${ticket.id}`,
  });
}

// REGLA: el gerente de cada área del ticket; sin ninguno activo, el GG (§2.7).
async function escalationRecipients(
  tx: Tx,
  areaIds: readonly string[],
): Promise<string[]> {
  const managers = await tx.userRole.findMany({
    where: {
      role: { code: "GERENTE_AREA" },
      areaId: { in: [...areaIds] },
      user: { isActive: true },
    },
    select: { userId: true },
  });
  if (managers.length > 0) return managers.map((m) => m.userId);
  const general = await tx.userRole.findMany({
    where: { role: { code: "GERENTE_GENERAL" }, user: { isActive: true } },
    select: { userId: true },
  });
  return general.map((g) => g.userId);
}
