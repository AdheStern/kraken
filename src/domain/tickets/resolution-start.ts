// src/domain/tickets/resolution-start.ts
// Desde cuándo se mide lo que tardó un ticket: su creación, la fecha para la que se programó o, si es trabajo previo
// cargado, su primer tramo (AGENTS.md §6, decisión 2026-12-31).

export type TimedTicket = {
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  scheduledFor: Date | null;
  isHistorical: boolean;
};

// REGLA: los días entre coordinar un trabajo y su fecha no son demora (§2.6 «Programado para»).
export function toServiceStart({
  createdAt,
  scheduledFor,
}: Pick<TimedTicket, "createdAt" | "scheduledFor">): Date {
  return scheduledFor && scheduledFor > createdAt ? scheduledFor : createdAt;
}

// POR QUÉ: el trabajo previo se carga con la fecha en que se coordinó y su primera respuesta es el inicio de su primer
// tramo (import-historical-ticket.ts). Un ticket resuelto antes de su fecha cuenta desde que se empezó a atender:
// desde lo programado daría una duración negativa.
export function toResolutionStart(ticket: TimedTicket): Date {
  const { createdAt, firstResponseAt, resolvedAt, isHistorical } = ticket;
  if (isHistorical)
    return firstResponseAt && firstResponseAt > createdAt
      ? firstResponseAt
      : createdAt;
  const start = toServiceStart(ticket);
  const isEarly = start > createdAt && resolvedAt && resolvedAt <= start;
  return isEarly ? (firstResponseAt ?? createdAt) : start;
}
