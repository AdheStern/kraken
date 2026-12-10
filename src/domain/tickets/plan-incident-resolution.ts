// src/domain/tickets/plan-incident-resolution.ts
// Decide qué tickets de un incidente mayor pasan a RESUELTO al resolverlo y por qué camino de la máquina de estados
// (§8), y cuáles se omiten con su motivo. Nunca CERRADO: cerrar es siempre de DIMA, ticket por ticket (AGENTS.md §2.6).
import { canTransitionTicket, type TicketStatus } from "./ticket-state-machine";

export type IncidentTicket = {
  id: string;
  status: TicketStatus;
  hasOwner: boolean;
  // POR QUÉ: quien resuelve el incidente puede no gestionar un ticket enlazado por su encargado de otra área.
  canManage: boolean;
};

export type IncidentSkipReason =
  | "YA_RESUELTO"
  | "CERRADO"
  | "CANCELADO"
  | "SIN_ENCARGADO"
  | "SIN_PERMISO";

export type IncidentResolutionPlan = {
  // path: los estados a aplicar en orden, sin el actual; el último es RESUELTO.
  resolve: { ticketId: string; path: TicketStatus[] }[];
  skipped: { ticketId: string; reason: IncidentSkipReason }[];
};

// REGLA: solo pasos del ciclo de trabajo; CERRADO y CANCELADO nunca son parte del camino (§2.6, §8).
const WORK_STATUSES: readonly TicketStatus[] = [
  "ASIGNADO",
  "EN_PROGRESO",
  "EN_ESPERA_CLIENTE",
  "RESUELTO",
];

const TERMINAL_REASONS: Partial<Record<TicketStatus, IncidentSkipReason>> = {
  RESUELTO: "YA_RESUELTO",
  CERRADO: "CERRADO",
  CANCELADO: "CANCELADO",
};

export function planIncidentResolution(
  tickets: readonly IncidentTicket[],
): IncidentResolutionPlan {
  const plan: IncidentResolutionPlan = { resolve: [], skipped: [] };
  for (const ticket of tickets) {
    const reason = skipReason(ticket);
    if (reason) plan.skipped.push({ ticketId: ticket.id, reason });
    else
      plan.resolve.push({
        ticketId: ticket.id,
        path: pathToResolved(ticket.status),
      });
  }
  return plan;
}

function skipReason(ticket: IncidentTicket): IncidentSkipReason | null {
  const terminal = TERMINAL_REASONS[ticket.status];
  if (terminal) return terminal;
  // REGLA: un ticket sin encargado no se resuelve: nadie respondería por él ante el cliente (§2.6).
  if (!ticket.hasOwner) return "SIN_ENCARGADO";
  if (!ticket.canManage) return "SIN_PERMISO";
  return null;
}

// POR QUÉ: camino más corto con la misma función de transición que valida el servidor, para no duplicar §8.
// TRAMPA: desde todo estado de trabajo se llega a RESUELTO; si §8 cambiara y no hubiera camino, se devuelve el salto
// directo y el servidor lo rechaza como estado inválido en vez de omitirlo en silencio.
function pathToResolved(from: TicketStatus): TicketStatus[] {
  const queue: { status: TicketStatus; path: TicketStatus[] }[] = [
    { status: from, path: [] },
  ];
  const seen = new Set<TicketStatus>([from]);
  while (queue.length > 0) {
    const current = queue.shift() as (typeof queue)[number];
    for (const next of WORK_STATUSES) {
      if (seen.has(next) || !canTransitionTicket(current.status, next))
        continue;
      const path = [...current.path, next];
      if (next === "RESUELTO") return path;
      seen.add(next);
      queue.push({ status: next, path });
    }
  }
  return ["RESUELTO"];
}
