// src/features/tickets/components/incidents/incident-header.tsx
// Cabecera del incidente mayor: número, estado, prioridad, título, áreas, tecnología, quién lo abrió, sus acciones y
// lo que ven los clientes frente a las notas internas (AGENTS.md §2.6, decisión 2026-12-10).
import { Lock, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { INCIDENT_STATUS_LABELS } from "../../incident-labels";
import type { MajorIncidentDetail } from "../../incident-types";
import { PRIORITY_CLASSES, PRIORITY_LABELS } from "../../ticket-labels";
import { formatDateTime } from "../ticket-dates";

type Props = { incident: MajorIncidentDetail; actions?: ReactNode };

export function IncidentHeader({ incident, actions }: Props) {
  const opened = `Abierto por ${incident.createdByName} el ${formatDateTime(incident.createdAt)}`;
  return (
    <section className="kr-solid flex flex-col gap-4 rounded-xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold tabular-nums">
              Incidente #{incident.number}
            </span>
            <Badge
              variant={incident.status === "ACTIVO" ? "default" : "secondary"}
            >
              {INCIDENT_STATUS_LABELS[incident.status]}
            </Badge>
            <Badge
              variant="secondary"
              className={PRIORITY_CLASSES[incident.priority]}
            >
              Prioridad {PRIORITY_LABELS[incident.priority].toLowerCase()}
            </Badge>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">
            {incident.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {incident.areaCodes.join(" / ")}
            {incident.technologyName && ` · ${incident.technologyName}`} ·{" "}
            {opened}
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Note
          icon={<Users aria-hidden="true" />}
          title="Lo que ven los clientes"
        >
          {incident.publicDescription}
        </Note>
        <Note icon={<Lock aria-hidden="true" />} title="Notas internas">
          {incident.internalNotes ?? "Sin notas. Solo las vería DIMA."}
        </Note>
      </div>
      {incident.status === "RESUELTO" && (
        <Note
          title={`Resuelto por ${incident.resolvedByName ?? "—"} el ${formatDateTime(incident.resolvedAt)}`}
        >
          {incident.resolutionSummary}
        </Note>
      )}
    </section>
  );
}

function Note({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-lg bg-muted/40 p-3 text-sm">
      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground [&_svg]:size-3.5">
        {icon}
        {title}
      </p>
      <p className="whitespace-pre-line">{children}</p>
    </div>
  );
}
