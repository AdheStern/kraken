// src/features/tickets/components/templates/ticket-template-list.tsx
// Plantillas de ticket de Administración agrupadas por área; las dadas de baja, plegadas al final (AGENTS.md §2.6).
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import type { TicketTemplateRow } from "../../queries/list-ticket-templates";
import { PRIORITY_LABELS } from "../../ticket-labels";

export function TicketTemplateList({ rows }: { rows: TicketTemplateRow[] }) {
  const active = rows.filter((row) => row.isActive);
  const inactive = rows.filter((row) => !row.isActive);
  if (rows.length === 0)
    return (
      <KrakenEmpty compact title="Todavía no hay plantillas de ticket.">
        Crea una para un trabajo que se repite: al dar de alta el ticket se
        elige y crea sus subtareas en orden.
      </KrakenEmpty>
    );
  return (
    <div className="grid gap-6">
      {groupByArea(active).map(([area, items]) => (
        <section key={area} className="grid gap-2">
          <h2 className="text-sm font-medium">{area}</h2>
          <TemplateRows rows={items} />
        </section>
      ))}
      {inactive.length > 0 && (
        <details className="group">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <ChevronRight
              className="size-4 transition-transform group-open:rotate-90 motion-reduce:transition-none"
              aria-hidden="true"
            />
            Dadas de baja
            <span className="tabular-nums">({inactive.length})</span>
          </summary>
          <div className="mt-3">
            <TemplateRows rows={inactive} showArea />
          </div>
        </details>
      )}
    </div>
  );
}

function TemplateRows({
  rows,
  showArea = false,
}: {
  rows: TicketTemplateRow[];
  showArea?: boolean;
}) {
  return (
    <ul className="kr-surface divide-y divide-border/60 rounded-xl">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={`/admin/plantillas-ticket/${row.id}`}
            className="grid gap-0.5 px-4 py-3 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4"
          >
            <span className="grid min-w-0 gap-0.5">
              <span className="font-medium">{row.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {showArea ? `${row.areaName} · ` : ""}
                {row.title}
              </span>
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Prioridad {PRIORITY_LABELS[row.priority].toLowerCase()} ·{" "}
              {row.subtaskCount === 1
                ? "1 subtarea"
                : `${row.subtaskCount} subtareas`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function groupByArea(rows: TicketTemplateRow[]) {
  const groups = new Map<string, TicketTemplateRow[]>();
  for (const row of rows)
    groups.set(row.areaName, [...(groups.get(row.areaName) ?? []), row]);
  return [...groups.entries()];
}
