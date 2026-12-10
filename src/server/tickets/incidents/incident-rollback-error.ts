// src/server/tickets/incidents/incident-rollback-error.ts
// Error que revierte una operación en bloque de un incidente mayor (crear sus tickets, resolverlo); toActionError lo
// traduce sin perder el texto.
import type { ErrorCode } from "@/lib/action-result";

// POR QUÉ: devolver un ActionResult a mitad del bloque confirmaría los tickets ya tocados; lanzar revierte todo.
export class IncidentRollbackError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "IncidentRollbackError";
  }
}
