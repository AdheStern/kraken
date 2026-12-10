// src/features/tickets/components/canned-responses/canned-response-list.tsx
// Respuestas predefinidas de Administración agrupadas por área; las dadas de baja, plegadas al final (AGENTS.md §2.6).
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import type { CannedResponseRow } from "../../queries/list-canned-responses";

export function CannedResponseList({ rows }: { rows: CannedResponseRow[] }) {
  const active = rows.filter((row) => row.isActive);
  const inactive = rows.filter((row) => !row.isActive);
  if (rows.length === 0)
    return (
      <KrakenEmpty compact title="Todavía no hay respuestas predefinidas.">
        Crea una para lo que escribes seguido en los tickets: «Recibimos tu
        pedido», «Necesitamos acceso remoto»… Se elige al comentar.
      </KrakenEmpty>
    );
  return (
    <div className="grid gap-6">
      {groupByArea(active).map(([area, items]) => (
        <section key={area} className="grid gap-2">
          <h2 className="text-sm font-medium">{area}</h2>
          <ResponseRows rows={items} />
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
            <ResponseRows rows={inactive} showArea />
          </div>
        </details>
      )}
    </div>
  );
}

function ResponseRows({
  rows,
  showArea = false,
}: {
  rows: CannedResponseRow[];
  showArea?: boolean;
}) {
  return (
    <ul className="kr-surface divide-y divide-border/60 rounded-xl">
      {rows.map((row) => (
        <li key={row.id}>
          <Link
            href={`/admin/respuestas-predefinidas/${row.id}`}
            className="grid gap-0.5 px-4 py-3 hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4"
          >
            <span className="grid min-w-0 gap-0.5">
              <span className="font-medium">{row.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {showArea ? `${row.areaName} · ` : ""}
                {row.body}
              </span>
            </span>
            <span className="text-xs text-muted-foreground">
              {row.isPublic ? "Al cliente" : "Interna"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function groupByArea(rows: CannedResponseRow[]) {
  const groups = new Map<string, CannedResponseRow[]>();
  for (const row of rows)
    groups.set(row.areaName, [...(groups.get(row.areaName) ?? []), row]);
  return [...groups.entries()];
}
