// src/features/dashboards/components/sla-hint.ts
// Texto bajo el SLA de resolución: de qué tickets sale, cumplidos e incumplidos, y por qué puede no haber dato
// (AGENTS.md §2.6 carga histórica, §2.7, §6).

export function slaHint(
  sla: { met: number; missed: number },
  whose?: string,
): string {
  const tickets = whose ? `tickets ${whose}` : "tickets";
  if (sla.met + sla.missed === 0)
    return `Sin ${tickets} con SLA medido resueltos en el periodo (la carga histórica no mide SLA)`;
  return `${sla.met} cumplidos · ${sla.missed} incumplidos de los ${tickets} resueltos en el periodo`;
}
