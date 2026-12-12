// src/features/dashboards/components/sla-watchlist-panel.tsx
// «SLA por vencer» del tablero operativo: los tickets abiertos a atender ya, por vencer y vencidos sin resolver
// (AGENTS.md §2.7, §6, decisión 2026-12-12). Foto de ahora; sin montos.
import Link from "next/link";
import { SlaBadge } from "@/features/sla/components/sla-badge";
import type { SlaWatchlistView, SlaWatchRow } from "../types";

type Props = { watchlist: SlaWatchlistView };

export function SlaWatchlistPanel({ watchlist }: Props) {
  return (
    <section className="kr-solid flex flex-col gap-3 rounded-xl p-4">
      <div>
        <h2 className="text-sm font-medium">SLA por vencer</h2>
        <p className="text-xs text-muted-foreground">
          Ahora, no del periodo: los tickets abiertos que ya pasaron el umbral
          de aviso y los que vencieron sin resolverse. Se recalcula cada 5
          minutos.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <WatchGroup
          title="Por vencer"
          group={watchlist.dueSoon}
          empty="Ningún ticket abierto está cerca de vencer."
        />
        <WatchGroup
          title="Vencidos sin resolver"
          group={watchlist.overdue}
          empty="Ningún ticket abierto tiene el SLA vencido."
        />
      </div>
    </section>
  );
}

function WatchGroup({
  title,
  group,
  empty,
}: {
  title: string;
  group: SlaWatchlistView["dueSoon"];
  empty: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <h3 className="text-xs font-medium text-muted-foreground">
        {title} · <span className="tabular-nums">{group.count}</span>
      </h3>
      {group.top.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border/60 text-sm">
          {group.top.map((row) => (
            <WatchItem key={`${row.ticketId}-${row.sla.kind}`} row={row} />
          ))}
        </ul>
      )}
      {group.count > group.top.length && (
        <p className="text-xs text-muted-foreground">
          Y {group.count - group.top.length} más; filtra por área para verlos.
        </p>
      )}
    </div>
  );
}

function WatchItem({ row }: { row: SlaWatchRow }) {
  return (
    <li className="flex flex-col gap-0.5 py-1.5">
      <Link
        href={`/tickets/${row.ticketId}`}
        className="truncate font-medium hover:underline"
        title={row.title}
      >
        <span className="tabular-nums">#{row.number}</span> {row.title}
      </Link>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
        <SlaBadge sla={row.sla} />
        <span className="truncate">{row.customerName}</span>
        <span>{row.ownerName ?? "Sin encargado"}</span>
      </span>
    </li>
  );
}
