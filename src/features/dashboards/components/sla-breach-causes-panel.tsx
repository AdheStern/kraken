// src/features/dashboards/components/sla-breach-causes-panel.tsx
// «Causas de incumplimiento» del tablero operativo: por qué se incumplieron los SLA de los tickets resueltos en el
// periodo, según el motivo que indicó quien gestiona el ticket (AGENTS.md §2.7, §6, decisión 2026-12-12).
import { BREACH_CAUSE_LABELS } from "@/features/sla/sla-breach-labels";
import type { OperationsDashboard } from "../types";

type Props = { rows: OperationsDashboard["slaBreachCauses"] };

export function SlaBreachCausesPanel({ rows }: Props) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <div>
        <h2 className="text-sm font-medium">Causas de incumplimiento</h2>
        <p className="text-xs text-muted-foreground">
          Primera respuesta y resolución incumplidas de los tickets resueltos en
          el periodo. El motivo lo indica quien gestiona el ticket, desde su
          detalle.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Ningún SLA incumplido en el periodo con estos filtros.
        </p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {rows.map((row) => (
            <li key={row.cause ?? "sin-motivo"} className="flex flex-col gap-1">
              <span className="flex justify-between gap-3">
                <span
                  className={row.cause ? "" : "text-muted-foreground italic"}
                >
                  {row.cause
                    ? BREACH_CAUSE_LABELS[row.cause]
                    : "Sin motivo indicado"}
                </span>
                <span className="tabular-nums">
                  {row.count} · {row.pct}%
                </span>
              </span>
              <span aria-hidden="true" className="h-1.5 rounded-full bg-muted">
                <span
                  className={`block h-full rounded-full ${row.cause ? "bg-destructive/70" : "bg-muted-foreground/40"}`}
                  style={{ width: `${(row.count * 100) / max}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
