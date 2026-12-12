// src/features/dashboards/components/term-usage-table.tsx
// Tabla de «Uso de las horas vendidas» para los contratos por vigencia: contratos (y cuántos sin tope), tope, lo
// descontado en el periodo y en toda la vigencia y el % del tope usado (decisión 2026-12-12). Sin montos.
import type { TermUsageRow } from "@/domain/dashboards/term-usage";
import { formatMinutes } from "@/lib/format-minutes";

export function TermUsageTable({
  rows,
  periodLabel,
}: {
  rows: TermUsageRow[];
  periodLabel: string;
}) {
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        No hay contratos por vigencia activos en el periodo con estos filtros.
      </p>
    );
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="text-left">
              <th className="py-1 pr-3 font-medium">Grupo</th>
              <th className="py-1 pr-3 text-right font-medium">Tope</th>
              <th className="py-1 pr-3 text-right font-medium">
                Descontadas en {periodLabel}
              </th>
              <th className="py-1 pr-3 text-right font-medium">
                Descontadas en la vigencia
              </th>
              <th className="py-1 text-right font-medium">Uso del tope</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((row) => (
              <TermLine key={row.key} row={row} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Un contrato sin tope suma a lo descontado, pero no al tope ni a su %:
        ese % mide solo los contratos con tope.
      </p>
    </>
  );
}

function TermLine({ row }: { row: TermUsageRow }) {
  const uncapped = row.uncapped > 0 ? ` (${row.uncapped} sin tope)` : "";
  return (
    <tr className="border-t border-border/60">
      <td className="py-1.5 pr-3">
        {row.label}
        <span className="text-xs text-muted-foreground">
          {" "}
          · {row.contracts} {row.contracts === 1 ? "contrato" : "contratos"}
          {uncapped}
        </span>
      </td>
      <td className="py-1.5 pr-3 text-right">
        {row.capMinutes > 0 ? formatMinutes(row.capMinutes) : "Sin tope"}
      </td>
      <td className="py-1.5 pr-3 text-right font-medium">
        {formatMinutes(row.periodMinutes)}
      </td>
      <td className="py-1.5 pr-3 text-right">
        {formatMinutes(row.usedMinutes)}
      </td>
      <td className="py-1.5 text-right">
        {row.capUsagePct === null ? "—" : `${row.capUsagePct}%`}
      </td>
    </tr>
  );
}
