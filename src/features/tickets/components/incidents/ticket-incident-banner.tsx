// src/features/tickets/components/incidents/ticket-incident-banner.tsx
// Aviso en el detalle del ticket: es parte de un incidente mayor, con el enlace a él (AGENTS.md §2.6).
import { Siren } from "lucide-react";
import Link from "next/link";
import type { TicketIncident } from "../../queries/get-ticket-incident";

export function TicketIncidentBanner({
  incident,
}: {
  incident: TicketIncident;
}) {
  const isActive = incident.status === "ACTIVO";
  return (
    <p
      className={`flex flex-wrap items-center gap-2 rounded-lg px-3 py-2 text-sm ${
        isActive
          ? "bg-warning/10 text-warning"
          : "bg-muted text-muted-foreground"
      }`}
    >
      <Siren className="size-4" aria-hidden="true" />
      <span>
        Parte del incidente mayor{" "}
        <Link
          href={`/tickets/incidentes/${incident.id}`}
          className="font-medium underline underline-offset-4"
        >
          #{incident.number} «{incident.title}»
        </Link>
        {isActive
          ? ". Sus actualizaciones llegan aquí como comentarios públicos."
          : ", ya resuelto."}
      </span>
    </p>
  );
}
