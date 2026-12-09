// src/server/tickets/conformity-on-status.ts
// Caché ticket.conformidad al cambiar de estado (AGENTS.md §2.11, decisión 2026-12-09): cada paso a RESUELTO abre
// el ciclo en PENDIENTE si la empresa tiene una cuenta del portal activa; el cierre la conserva (el cliente aún
// puede calificar) y cualquier otro estado cierra el ciclo.
import type { ConformityStatus } from "@/domain/tickets/conformity-window";
import type { TicketStatus } from "@/domain/tickets/ticket-state-machine";
import type { Tx } from "@/server/db";

export async function conformityOnStatus(
  tx: Tx,
  ticketId: string,
  to: TicketStatus,
): Promise<{ conformity?: ConformityStatus | null }> {
  if (to === "CERRADO") return {};
  if (to !== "RESUELTO") return { conformity: null };
  const ticket = await tx.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { customerId: true, isHistorical: true },
  });
  // POR QUÉ: un histórico no envía avisos (§2.6) y sin cuenta del portal nadie puede responder.
  if (ticket.isHistorical) return { conformity: null };
  const accounts = await tx.userProfile.count({
    where: {
      customerId: ticket.customerId,
      isActive: true,
      roles: { some: { role: { code: "CLIENTE" } } },
    },
  });
  return { conformity: accounts > 0 ? "PENDIENTE" : null };
}
