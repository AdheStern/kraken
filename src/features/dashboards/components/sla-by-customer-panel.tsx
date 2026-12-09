// src/features/dashboards/components/sla-by-customer-panel.tsx
// «SLA por cliente» del tablero operativo: primera respuesta y resolución de los tickets resueltos en el periodo,
// con los clientes de más incumplimientos primero (AGENTS.md §2.7, §6). Sin montos.
import type { SlaCustomerRow } from "@/domain/dashboards/sla-by-customer";

const MAX_ROWS = 10;

type Props = { rows: SlaCustomerRow[] };

export function SlaByCustomerPanel({ rows }: Props) {
  const shown = rows.slice(0, MAX_ROWS);
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <h2 className="text-sm font-medium">SLA por cliente</h2>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ningún ticket con SLA medido se resolvió en el periodo con estos
          filtros.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="text-left">
                <th className="py-1 pr-3 font-medium">Cliente</th>
                <th className="py-1 pr-3 text-right font-medium">
                  Primera respuesta
                </th>
                <th className="py-1 pr-3 text-right font-medium">Resolución</th>
                <th className="py-1 text-right font-medium">Incumplidos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {shown.map((row) => (
                <tr key={row.customerId}>
                  <td
                    className="max-w-64 truncate py-1.5 pr-3"
                    title={row.customerName}
                  >
                    {row.customerName}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {pct(row.firstResponse)}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {pct(row.resolution)}
                  </td>
                  <td
                    className={`py-1.5 text-right font-medium tabular-nums ${row.missed > 0 ? "text-destructive" : ""}`}
                  >
                    {row.missed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > MAX_ROWS && (
        <p className="text-xs text-muted-foreground">
          Y {rows.length - MAX_ROWS} clientes más en el Excel del tablero.
        </p>
      )}
    </section>
  );
}

// POR QUÉ: «—» cuando no hay mediciones cerradas de ese tipo; el porcentaje va con el cumplido sobre el total.
function pct(compliance: SlaCustomerRow["resolution"]): string {
  if (compliance.pct === null) return "—";
  return `${compliance.pct}% (${compliance.met}/${compliance.met + compliance.missed})`;
}
