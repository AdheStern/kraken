// src/features/dashboards/components/hours-usage-table.tsx
// Tabla de «Uso de las horas vendidas» para las bolsas de horas: vendidas, descontadas, % de uso, vencidas y, por
// cliente, lo trabajado sin bolsa (decisión 2026-11-05). Sin montos.
import type { UsageRow } from "@/domain/dashboards/hours-usage";
import { formatMinutes } from "@/lib/format-minutes";

type Props = { rows: UsageRow[]; withPending: boolean };

export function HoursUsageTable({ rows, withPending }: Props) {
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        No hay bolsas de horas activas en el periodo con estos filtros.
      </p>
    );
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              <th className="py-1 pr-3 font-medium">Grupo</th>
              <th className="py-1 pr-3 text-right font-medium">Vendidas</th>
              <th className="py-1 pr-3 text-right font-medium">Descontadas</th>
              <th className="py-1 pr-3 text-right font-medium">Uso</th>
              <th className="py-1 pr-3 text-right font-medium">Vencidas</th>
              {withPending && (
                <th className="py-1 text-right font-medium">Sin bolsa</th>
              )}
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((row) => (
              <UsageLine key={row.key} row={row} withPending={withPending} />
            ))}
          </tbody>
        </table>
      </div>
      {withPending && (
        <p className="text-xs text-muted-foreground">
          «Sin bolsa» es trabajo cerrado que no cupo en lo vendido: ese cliente
          necesita más horas o se le cotizó de menos.
        </p>
      )}
    </>
  );
}

function UsageLine({
  row,
  withPending,
}: {
  row: UsageRow;
  withPending: boolean;
}) {
  return (
    <tr className="border-t border-border/60">
      <td className="py-1.5 pr-3">
        {row.label}
        <span className="text-xs text-muted-foreground">
          {" "}
          · {row.bags} {row.bags === 1 ? "bolsa" : "bolsas"}
        </span>
      </td>
      <td className="py-1.5 pr-3 text-right">
        {formatMinutes(row.soldMinutes)}
      </td>
      <td className="py-1.5 pr-3 text-right">
        {formatMinutes(row.consumedMinutes)}
      </td>
      <td className="py-1.5 pr-3 text-right font-medium">
        {row.usagePct === null ? "—" : `${row.usagePct}%`}
      </td>
      <td className="py-1.5 pr-3 text-right">
        {formatMinutes(row.expiredMinutes)}
      </td>
      {withPending && (
        <td
          className={`py-1.5 text-right ${row.pendingMinutes > 0 ? "font-medium text-warning" : ""}`}
        >
          {formatMinutes(row.pendingMinutes)}
        </td>
      )}
    </tr>
  );
}
