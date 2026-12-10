// src/features/tickets/components/incidents/customer-incident-notice.tsx
// Aviso del portal: un incidente que afecta a la empresa, con su última actualización y sus tickets afectados
// (AGENTS.md §2.11, decisión 2026-12-10).
import { Siren } from "lucide-react";
import Link from "next/link";
import type { CustomerIncidentNotice as Notice } from "../../incident-types";
import { formatDateTime } from "../ticket-dates";

export function CustomerIncidentNotice({ notice }: { notice: Notice }) {
  return (
    <section
      aria-label={`Incidente en curso: ${notice.title}`}
      className="flex flex-col gap-2 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm"
    >
      <h2 className="flex items-center gap-2 font-semibold text-warning">
        <Siren className="size-4" aria-hidden="true" />
        Incidente en curso: {notice.title}
      </h2>
      <p className="whitespace-pre-line">
        {notice.latestUpdate?.body ?? notice.publicDescription}
      </p>
      {notice.latestUpdate && (
        <p className="text-xs text-muted-foreground">
          Actualizado el {formatDateTime(notice.latestUpdate.createdAt)}
        </p>
      )}
      <p className="flex flex-wrap gap-x-3 gap-y-1">
        <span className="text-muted-foreground">Tus tickets afectados:</span>
        {notice.tickets.map((t) => (
          <Link
            key={t.id}
            href={`/cliente/tickets/${t.id}`}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            #{t.number} {t.title}
          </Link>
        ))}
      </p>
    </section>
  );
}
