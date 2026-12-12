// src/domain/sla/sla-watchlist.ts
// Tickets abiertos a vigilar por su SLA (AGENTS.md §2.7, decisión 2026-12-12): los que ya consumieron sla.alerta_pct
// de un reloj en curso, del que vence antes al que vence después, y los que ya lo incumplieron sin resolverse, del
// más atrasado al menos.

type Clock = {
  status: "EN_CURSO" | "PAUSADO" | "CUMPLIDO" | "INCUMPLIDO";
  elapsedMinutes: number;
  targetMinutes: number;
};

export type SlaWatchlist<T> = { dueSoon: T[]; overdue: T[] };

export function toSlaWatchlist<T extends Clock>(
  clocks: readonly T[],
  alertPct: number,
): SlaWatchlist<T> {
  const remaining = (c: T) => c.targetMinutes - c.elapsedMinutes;
  const dueSoon = clocks
    .filter(
      (c) =>
        c.status === "EN_CURSO" &&
        c.elapsedMinutes * 100 >= alertPct * c.targetMinutes,
    )
    .sort((a, b) => remaining(a) - remaining(b));
  const overdue = clocks
    .filter((c) => c.status === "INCUMPLIDO")
    .sort((a, b) => remaining(a) - remaining(b));
  return { dueSoon, overdue };
}
