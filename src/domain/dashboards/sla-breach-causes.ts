// src/domain/dashboards/sla-breach-causes.ts
// Causas de incumplimiento del SLA (AGENTS.md §2.7, §6, decisión 2026-12-12): cuántas mediciones incumplidas tiene
// cada motivo, de la más frecuente a la menos, con las que nadie explicó al final.
import { sharePct } from "./stats";
import type { SlaOutcome } from "./ticket-kpis";

export type BreachCauseCount<C extends string> = {
  // null = sin motivo indicado
  cause: C | null;
  count: number;
  pct: number | null;
};

export function slaBreachCauses<C extends string>(
  rows: readonly { status: SlaOutcome; cause: C | null }[],
): BreachCauseCount<C>[] {
  const breached = rows.filter((r) => r.status === "INCUMPLIDO");
  const counts = new Map<C | null, number>();
  for (const row of breached)
    counts.set(row.cause, (counts.get(row.cause) ?? 0) + 1);
  return [...counts.entries()]
    .map(([cause, count]) => ({
      cause,
      count,
      pct: sharePct(count, breached.length),
    }))
    .sort(
      (a, b) =>
        Number(a.cause === null) - Number(b.cause === null) ||
        b.count - a.count ||
        String(a.cause).localeCompare(String(b.cause)),
    );
}
