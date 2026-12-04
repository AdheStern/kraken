// src/features/tickets/components/ticket-export-link.tsx
// Botón «Excel» de la vista de lista de tickets: descarga lo que la lista muestra, con sus filtros y orden,
// sin paginar (AGENTS.md §5).
import { Download } from "lucide-react";

type Props = { query: string; projectId?: string };

export function TicketExportLink({ query, projectId }: Props) {
  const params = new URLSearchParams(query);
  for (const key of ["modo", "pagina", "filas"]) params.delete(key);
  if (projectId) params.set("proyecto", projectId);
  const search = params.toString();
  return (
    <a
      href={`/api/tickets/export.xlsx${search ? `?${search}` : ""}`}
      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-input px-2.5 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <Download className="size-4" aria-hidden="true" />
      Excel
    </a>
  );
}
