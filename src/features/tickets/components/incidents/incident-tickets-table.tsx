// src/features/tickets/components/incidents/incident-tickets-table.tsx
// Tickets enlazados al incidente mayor que el usuario ve: número, cliente, estado y encargado, con «Quitar»
// (AGENTS.md §2.6, decisión 2026-12-10).
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { MajorIncidentDetail } from "../../incident-types";
import { STATUS_LABELS } from "../../ticket-labels";
import { toTicketHref } from "../../ticket-origin";
import { UnlinkTicketButton } from "./unlink-ticket-button";

type Props = { incident: MajorIncidentDetail; actions?: ReactNode };

export function IncidentTicketsTable({ incident, actions }: Props) {
  const { ticketRows: rows, hiddenTickets } = incident;
  return (
    <section className="flex flex-col gap-3" aria-labelledby="incident-tickets">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="incident-tickets" className="text-lg font-semibold">
          Tickets afectados
        </h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {rows.length === 0 ? (
        <p className="kr-surface rounded-xl px-4 py-6 text-center text-sm text-muted-foreground">
          {incident.canManage
            ? "Ningún ticket todavía. Enlaza los que ya existen o crea uno por cada cliente afectado."
            : "No ves ningún ticket de este incidente."}
        </p>
      ) : (
        <div className="kr-surface overflow-x-auto rounded-xl">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">#</TableHead>
                <TableHead>Cliente</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Encargado</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="tabular-nums">
                    <Link
                      href={toTicketHref(
                        t.id,
                        `/tickets/incidentes/${incident.id}`,
                      )}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      #{t.number}
                    </Link>
                  </TableCell>
                  <TableCell>{t.customerName}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{STATUS_LABELS[t.status]}</Badge>
                  </TableCell>
                  <TableCell>{t.ownerName ?? "Sin encargado"}</TableCell>
                  <TableCell className="text-right">
                    {t.canUnlink && (
                      <UnlinkTicketButton
                        incidentId={incident.id}
                        ticketId={t.id}
                        number={t.number}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {hiddenTickets > 0 && (
        <p className="text-xs text-muted-foreground">
          {hiddenTickets === 1
            ? "Hay 1 ticket más de otras áreas que no ves."
            : `Hay ${hiddenTickets} tickets más de otras áreas que no ves.`}
        </p>
      )}
    </section>
  );
}
