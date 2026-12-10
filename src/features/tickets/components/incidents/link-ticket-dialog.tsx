// src/features/tickets/components/incidents/link-ticket-dialog.tsx
// «Enlazar ticket»: elige uno de los tickets abiertos que el usuario gestiona y que no son de otro incidente
// (AGENTS.md §2.6, decisión 2026-12-10).
"use client";

import { Link2, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { linkTicketToIncident } from "../../actions/link-ticket-to-incident";
import type { LinkableTicket } from "../../incident-types";
import { useTicketAction } from "../use-ticket-action";

type Props = { incidentId: string; tickets: LinkableTicket[] };

export function LinkTicketDialog({ incidentId, tickets }: Props) {
  const [open, setOpen] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const { run, isPending, error } = useTicketAction();

  async function submit() {
    if (!ticketId) return;
    const done = await run(() =>
      linkTicketToIncident({ incidentId, ticketId }),
    );
    if (done) {
      setTicketId(null);
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Link2 aria-hidden="true" />
        Enlazar ticket
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Enlazar un ticket</DialogTitle>
          <DialogDescription>
            Sus clientes verán las actualizaciones del incidente como
            comentarios públicos del ticket.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Ticket" required htmlFor="incident-link-ticket">
          <CatalogCombobox
            id="incident-link-ticket"
            options={tickets}
            value={ticketId}
            onChange={setTicketId}
            placeholder={
              tickets.length > 0
                ? "Número, título o cliente"
                : "No tienes tickets abiertos para enlazar"
            }
            disabled={tickets.length === 0}
          />
        </FormField>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button onClick={submit} disabled={!ticketId || isPending}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Enlazar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
