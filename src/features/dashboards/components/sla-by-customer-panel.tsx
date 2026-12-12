// src/features/dashboards/components/sla-by-customer-panel.tsx
// «Tickets y SLA por cliente» del tablero operativo: tickets del periodo, % de resolución, promedios de respuesta y
// resolución y cumplimiento del SLA, con los clientes de más incumplimientos primero (AGENTS.md §2.7, §6). Sin montos.
import type { SlaCustomerRow } from "@/domain/dashboards/sla-by-customer";
import { formatMinutes } from "@/lib/format-minutes";

const MAX_ROWS = 10;

const HEADERS = [
  "Tickets",
  "% resolución",
  "Prom. respuesta",
  "Prom. resolución",
  "SLA 1.ª respuesta",
  "SLA resolución",
];

type Props = { rows: SlaCustomerRow[] };

export function SlaByCustomerPanel({ rows }: Props) {
  const shown = rows.slice(0, MAX_ROWS);
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <h2 className="text-sm font-medium">Tickets y SLA por cliente</h2>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ningún cliente tuvo tickets ni SLA medido en el periodo con estos
          filtros.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr className="text-left">
                <th className="py-1 pr-3 font-medium">Cliente</th>
                {HEADERS.map((h) => (
                  <th key={h} className="py-1 pr-3 text-right font-medium">
                    {h}
                  </th>
                ))}
                <th className="py-1 text-right font-medium">Incumplidos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {shown.map((row) => (
                <CustomerRow key={row.customerId} row={row} />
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

function CustomerRow({ row }: { row: SlaCustomerRow }) {
  const { flow } = row;
  const cells = [
    flow ? String(flow.created) : "—",
    flow?.resolutionPct == null ? "—" : `${flow.resolutionPct}%`,
    minutes(flow?.avgFirstResponseMinutes),
    minutes(flow?.avgResolutionMinutes),
    pct(row.firstResponse),
    pct(row.resolution),
  ];
  return (
    <tr>
      <td className="max-w-64 truncate py-1.5 pr-3" title={row.customerName}>
        {row.customerName}
      </td>
      {cells.map((value, i) => (
        <td
          key={HEADERS[i]}
          className="whitespace-nowrap py-1.5 pr-3 text-right tabular-nums"
        >
          {value}
        </td>
      ))}
      <td
        className={`py-1.5 text-right font-medium tabular-nums ${row.missed > 0 ? "text-destructive" : ""}`}
      >
        {row.missed}
      </td>
    </tr>
  );
}

const minutes = (value: number | null | undefined) =>
  value == null ? "—" : formatMinutes(value);

// POR QUÉ: «—» cuando no hay mediciones cerradas de ese tipo; el porcentaje va con el cumplido sobre el total.
function pct(compliance: SlaCustomerRow["resolution"]): string {
  if (compliance.pct === null) return "—";
  return `${compliance.pct}% (${compliance.met}/${compliance.met + compliance.missed})`;
}
