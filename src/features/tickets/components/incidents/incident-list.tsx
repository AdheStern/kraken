// src/features/tickets/components/incidents/incident-list.tsx
// Incidentes mayores con su estado, prioridad, áreas y cuántos tickets agrupan; cada uno abre su detalle
// (AGENTS.md §2.6, decisión 2026-12-10).
import Link from "next/link";
import { KrakenEmpty } from "@/components/brand/kraken-empty";
import { Badge } from "@/components/ui/badge";
import { INCIDENT_STATUS_LABELS } from "../../incident-labels";
import type { MajorIncidentListItem } from "../../incident-types";
import { PRIORITY_CLASSES, PRIORITY_LABELS } from "../../ticket-labels";
import { formatDateTime } from "../ticket-dates";

export function IncidentList({
  incidents,
}: {
  incidents: MajorIncidentListItem[];
}) {
  if (incidents.length === 0)
    return (
      <KrakenEmpty title="No hay incidentes mayores">
        Cuando una misma falla afecte a varios clientes, crea un incidente para
        avisarles a todos a la vez y resolver sus tickets en bloque.
      </KrakenEmpty>
    );
  return (
    <ul className="kr-solid divide-y divide-border/60 rounded-xl">
      {incidents.map((i) => (
        <li
          key={i.id}
          className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm"
        >
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2">
              <span className="font-semibold tabular-nums">#{i.number}</span>
              <Link
                href={`/tickets/incidentes/${i.id}`}
                className="font-medium underline-offset-4 hover:underline"
              >
                {i.title}
              </Link>
              <Badge variant={i.status === "ACTIVO" ? "default" : "secondary"}>
                {INCIDENT_STATUS_LABELS[i.status]}
              </Badge>
              <Badge
                variant="secondary"
                className={PRIORITY_CLASSES[i.priority]}
              >
                {PRIORITY_LABELS[i.priority]}
              </Badge>
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {i.areaCodes.join(" / ")}
              {i.technologyName && ` · ${i.technologyName}`} · desde{" "}
              {formatDateTime(i.createdAt)}
              {i.resolvedAt && ` · resuelto ${formatDateTime(i.resolvedAt)}`}
            </p>
          </div>
          <span className="text-xs tabular-nums text-muted-foreground">
            {i.tickets} {i.tickets === 1 ? "ticket" : "tickets"}
          </span>
        </li>
      ))}
    </ul>
  );
}
