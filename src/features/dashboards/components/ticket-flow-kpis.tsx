// src/features/dashboards/components/ticket-flow-kpis.tsx
// Fila «Tickets del periodo» del tablero operativo: cuántos entraron, su % de resolución y los tiempos promedio de
// primera respuesta y de resolución, en tiempo de calendario (AGENTS.md §6). Sin montos.
import type { TicketFlow } from "@/domain/dashboards/ticket-flow";
import { formatMinutes } from "@/lib/format-minutes";
import { KpiTile } from "./kpi-tile";

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

const minutes = (value: number | null) =>
  value === null ? "—" : formatMinutes(value);

export function TicketFlowKpis({ flow }: { flow: TicketFlow }) {
  return (
    <section
      aria-label="Tickets del periodo"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
    >
      <KpiTile
        label="Tickets del periodo"
        value={flow.created.toLocaleString("en-US")}
        hint={`Entraron en el periodo · ${count(flow.cancelled, "cancelado", "cancelados")}`}
      />
      <KpiTile
        label="% de resolución"
        value={
          flow.resolutionPct === null
            ? "—"
            : `${flow.resolutionPct.toLocaleString("en-US")}%`
        }
        hint={`${count(flow.resolved, "resuelto", "resueltos")} de los que entraron, sin cancelados`}
      />
      <KpiTile
        label="Tiempo promedio de respuesta"
        value={minutes(flow.avgFirstResponseMinutes)}
        hint={`Primera respuesta de ${count(flow.responded, "ticket", "tickets")}`}
      />
      <KpiTile
        label="Tiempo promedio de resolución"
        value={minutes(flow.avgResolutionMinutes)}
        hint={`${count(flow.resolvedInPeriod, "ticket resuelto", "tickets resueltos")} en el periodo`}
      />
    </section>
  );
}
