// src/features/tickets/components/schedule-ticket-dialog.tsx
// Programa un ticket que aún no se empezó a atender, cambia su fecha o la quita (AGENTS.md §2.6, §2.7).
"use client";

import { formatInTimeZone } from "date-fns-tz";
import { LoaderCircle } from "lucide-react";
import { useState } from "react";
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
import { BUSINESS_TIME_ZONE } from "@/domain/calendar/business-date";
import { setTicketSchedule } from "../actions/set-ticket-schedule";
import { ScheduledForField } from "./scheduled-for-field";
import { useTicketAction } from "./use-ticket-action";

type Props = { ticketId: string; scheduledFor: string | null };

export function ScheduleTicketDialog({ ticketId, scheduledFor }: Props) {
  const current = scheduledFor
    ? formatInTimeZone(scheduledFor, BUSINESS_TIME_ZONE, "yyyy-MM-dd'T'HH:mm")
    : null;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(current);
  const { run, isPending, error } = useTicketAction();

  async function save(next: string | null) {
    if (await run(() => setTicketSchedule({ ticketId, scheduledFor: next })))
      setOpen(false);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setValue(current);
        setOpen(next);
      }}
    >
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        {current ? "Cambiar fecha programada" : "Programar"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Programar el ticket</DialogTitle>
          <DialogDescription>
            Para un trabajo coordinado con el cliente. El SLA y la duración
            cuentan desde esta fecha, no desde que se creó el ticket.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Programado para" htmlFor="ticket-scheduled-for">
          <ScheduledForField
            id="ticket-scheduled-for"
            value={value}
            onChange={setValue}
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
          {current && (
            <Button
              variant="ghost"
              disabled={isPending}
              onClick={() => save(null)}
            >
              Quitar la fecha
            </Button>
          )}
          <Button
            onClick={() => save(value)}
            disabled={isPending || !value || value === current}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar fecha
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
