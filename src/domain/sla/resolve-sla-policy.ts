// src/domain/sla/resolve-sla-policy.ts
// Elige la política de SLA de un ticket entre las de su modalidad y prioridad: la propia de su cliente si está
// activa; si no, la general activa; si no hay, no se mide (AGENTS.md §2.7, decisión 2026-12-12).

export type SlaPolicyCandidate = {
  customerId: string | null;
  isActive: boolean;
};

// REGLA [CONFIRMAR]: la propia del cliente reemplaza a la general; una propia inactiva vuelve a la general.
export function resolveSlaPolicy<T extends SlaPolicyCandidate>(
  candidates: readonly T[],
  customerId: string,
): T | null {
  const active = candidates.filter((c) => c.isActive);
  return (
    active.find((c) => c.customerId === customerId) ??
    active.find((c) => c.customerId === null) ??
    null
  );
}
