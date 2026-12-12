// src/features/dashboards/components/operations-kpis.tsx
// Fila de cifras del tablero operativo: horas vendidas y descontadas de las bolsas de horas (ponderadas y reales), lo
// descontado en contratos por vigencia (decisión 2026-12-12), SLA de resolución, satisfacción del cliente y bolsas en riesgo hoy (AGENTS.md §6). Sin montos: lo ve también el ingeniero (regla 12).
import { formatMinutes } from "@/lib/format-minutes";
import type { OperationsDashboard } from "../types";
import { KpiTile } from "./kpi-tile";
import { satisfactionHint } from "./satisfaction-hint";
import { slaHint } from "./sla-hint";

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

const pct = (value: number | null) =>
  value === null ? "—" : `${value.toLocaleString("en-US")}%`;

export function OperationsKpis({ board }: { board: OperationsDashboard }) {
  const { hours, sla } = board;
  return (
    <section
      aria-label="Cifras del periodo"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      <KpiTile
        label="Horas vendidas"
        value={formatMinutes(hours.soldMinutes)}
        hint={`Vencidas sin usar: ${formatMinutes(hours.expiredMinutes)}`}
      />
      <KpiTile
        label="Horas descontadas"
        value={formatMinutes(hours.consumedWeightedMinutes)}
        hint={`Bolsas de horas, de los tickets cerrados en el periodo · tiempo real de esos tickets (con los contratos): ${formatMinutes(hours.consumedRealMinutes)} · recargo ${formatMinutes(hours.surchargeMinutes)} por horario y redondeo`}
      />
      <KpiTile
        label="Descontado en contratos por vigencia"
        value={formatMinutes(hours.termUsedMinutes)}
        hint={`${count(hours.termTickets, "ticket cerrado", "tickets cerrados")} en el periodo · ${count(board.termContracts.summary.active, "contrato activo", "contratos activos")} hoy`}
      />
      <KpiTile
        label="SLA de resolución"
        value={pct(sla.resolution.pct)}
        hint={`${slaHint(sla.resolution)} · primera respuesta ${pct(sla.firstResponse.pct)}`}
      />
      <KpiTile
        label="Satisfacción del cliente"
        value={pct(board.satisfaction.satisfiedPct)}
        hint={satisfactionHint(board.satisfaction)}
      />
      <KpiTile
        label="Bolsas en riesgo hoy"
        value={String(board.bagsAtRisk.count)}
        hint={`Pendiente sin bolsa: ${formatMinutes(hours.pendingMinutes)}`}
      />
    </section>
  );
}
