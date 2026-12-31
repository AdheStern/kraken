// src/domain/tickets/resolution-start.ts
// Desde cuándo se mide lo que tardó un ticket: su creación o, si es trabajo previo cargado, su primer tramo
// (AGENTS.md §6, decisión 2026-12-31).

export type TimedTicket = {
  createdAt: Date;
  firstResponseAt: Date | null;
  isHistorical: boolean;
};

// POR QUÉ: el trabajo previo se carga con la fecha en que se coordinó; los días hasta la sesión programada no son
// demora. Su primera respuesta es el inicio de su primer tramo (import-historical-ticket.ts).
export function toResolutionStart(ticket: TimedTicket): Date {
  const { createdAt, firstResponseAt, isHistorical } = ticket;
  return isHistorical && firstResponseAt && firstResponseAt > createdAt
    ? firstResponseAt
    : createdAt;
}
