// src/features/dashboards/components/customer-wait-panel.tsx
// «Uso de la espera del cliente» del tablero operativo: qué parte de su vida pasaron en pausa los tickets resueltos
// en el periodo y cuántas pausas empezaron con la resolución en riesgo, por encargado y por cliente (AGENTS.md
// §2.7, §6, decisión 2026-12-12).
import type { WaitGroup } from "@/domain/dashboards/customer-wait-summary";
import type { OperationsDashboard } from "../types";

const TOP = 8;

type Props = { wait: OperationsDashboard["customerWait"] };

export function CustomerWaitPanel({ wait }: Props) {
  const { total } = wait;
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <div>
        <h2 className="text-sm font-medium">Uso de la espera del cliente</h2>
        <p className="text-xs text-muted-foreground">
          Tickets resueltos en el periodo que pasaron por «En espera del
          cliente». Una pausa en riesgo empezó con la resolución ya en el umbral
          de alerta del SLA: revísala, la pausa detiene el reloj.
        </p>
      </div>
      {total.tickets === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ningún ticket resuelto con SLA en el periodo con estos filtros.
        </p>
      ) : (
        <>
          <p className="text-sm tabular-nums">
            {total.withPause} de {total.tickets} con pausa ·{" "}
            {total.pausedPct ?? 0}% del tiempo en pausa ·{" "}
            <span className={total.latePauses > 0 ? "text-destructive" : ""}>
              {total.latePauses} pausas en riesgo
            </span>
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <WaitTable title="Por encargado" rows={wait.byOwner} />
            <WaitTable title="Por cliente" rows={wait.byCustomer} />
          </div>
        </>
      )}
    </section>
  );
}

function WaitTable({ title, rows }: { title: string; rows: WaitGroup[] }) {
  return (
    <table className="w-full text-sm">
      <caption className="pb-1 text-left text-xs font-medium text-muted-foreground">
        {title}
      </caption>
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th className="text-left font-normal">Nombre</th>
          <th className="text-right font-normal">Con pausa</th>
          <th className="text-right font-normal">% en pausa</th>
          <th className="text-right font-normal">En riesgo</th>
        </tr>
      </thead>
      <tbody>
        {rows.slice(0, TOP).map((row) => (
          <tr key={row.id || "sin-encargado"} className="border-t">
            <td className="py-1">{row.name}</td>
            <td className="text-right tabular-nums">
              {row.withPause}/{row.tickets}
            </td>
            <td className="text-right tabular-nums">{row.pausedPct ?? 0}%</td>
            <td
              className={`text-right tabular-nums ${row.latePauses > 0 ? "text-destructive" : ""}`}
            >
              {row.latePauses}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
