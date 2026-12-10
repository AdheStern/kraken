// src/domain/security/idle-session.ts
// Estado de una sesión según su inactividad: activa, en aviso el último minuto o vencida (AGENTS.md §2.11;
// R5 del informe de Aranda; ISO 27001 A.8.5).
export const IDLE_WARNING_MS = 60_000;

export type IdleState =
  | { kind: "ACTIVA" }
  | { kind: "AVISO"; secondsLeft: number }
  | { kind: "VENCIDA" };

export function toIdleState(
  lastActivityMs: number,
  nowMs: number,
  timeoutMinutes: number,
): IdleState {
  const leftMs = lastActivityMs + timeoutMinutes * 60_000 - nowMs;
  if (leftMs <= 0) return { kind: "VENCIDA" };
  if (leftMs <= IDLE_WARNING_MS)
    return { kind: "AVISO", secondsLeft: Math.ceil(leftMs / 1000) };
  return { kind: "ACTIVA" };
}
