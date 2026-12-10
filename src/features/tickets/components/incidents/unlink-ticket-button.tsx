// src/features/tickets/components/incidents/unlink-ticket-button.tsx
// Quita un ticket del incidente mayor; el ticket sigue igual, solo deja de recibir sus actualizaciones (§2.6).
"use client";

import { LoaderCircle, Unlink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { unlinkTicketFromIncident } from "../../actions/unlink-ticket-from-incident";
import { useTicketAction } from "../use-ticket-action";

type Props = { incidentId: string; ticketId: string; number: number };

export function UnlinkTicketButton({ incidentId, ticketId, number }: Props) {
  const { run, isPending, error } = useTicketAction();
  return (
    <span className="flex items-center justify-end gap-2">
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
      <Button
        size="sm"
        variant="ghost"
        disabled={isPending}
        aria-label={`Quitar el ticket #${number} del incidente`}
        onClick={() =>
          run(() => unlinkTicketFromIncident({ incidentId, ticketId }))
        }
      >
        {isPending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Unlink aria-hidden="true" />
        )}
        Quitar
      </Button>
    </span>
  );
}
