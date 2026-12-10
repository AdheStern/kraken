// src/features/tickets/components/close-ticket-dialog.tsx
// Cierra un ticket resuelto y muestra lo que se descontó de las bolsas, lo que quedó sin bolsa y el redondeo
// perdonado (AGENTS.md §2.6 cuantización y descuento al cierre). Si el cliente aún no respondió su conformidad,
// lo advierte sin bloquear: cerrar es de DIMA (§2.11, decisión 2026-12-09). También advierte el trabajo fuera de la
// vigencia de una bolsa y lo que quedará sin bolsa (§2.4; M6).
"use client";

import { LoaderCircle } from "lucide-react";
import { useState } from "react";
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
import { formatMinutes } from "@/lib/format-minutes";
import type { ClosedTicket } from "@/server/tickets/close-ticket-hours";
import { closeTicket } from "../actions/close-ticket";
import type { TicketProjection } from "../types";
import { CoverageDiversionsNotice } from "./coverage-diversions-notice";
import { useTicketAction } from "./use-ticket-action";

type Props = {
  ticketId: string;
  awaitsCustomer: boolean;
  projection: TicketProjection;
};

export function CloseTicketDialog({
  ticketId,
  awaitsCustomer,
  projection,
}: Props) {
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState<ClosedTicket | null>(null);
  const { run, isPending, error, refresh } = useTicketAction();
  const finish = () => {
    setOpen(false);
    refresh();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) =>
        next ? setOpen(true) : closed ? finish() : setOpen(false)
      }
    >
      <DialogTrigger render={<Button size="sm" />}>Cerrar ticket</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {closed ? "Ticket cerrado" : "Cerrar el ticket"}
          </DialogTitle>
          <DialogDescription>
            {closed
              ? "Las horas ya se descontaron de las bolsas."
              : "Se descuentan sus horas de las bolsas en el orden de la jerarquía, con el mismo cálculo del consumo proyectado. Si hay que corregir algo, se puede reabrir."}
          </DialogDescription>
        </DialogHeader>
        {!closed && awaitsCustomer && (
          <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
            El cliente aún no respondió si quedó conforme y su plazo no venció.
            Puedes cerrar igual: podrá calificarlo durante el mismo plazo
            después del cierre.
          </p>
        )}
        {!closed && <CoverageDiversionsNotice projection={projection} />}
        {!closed &&
          projection.diversions.length === 0 &&
          projection.pendingMinutes > 0 && (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
              {formatMinutes(projection.pendingMinutes)} no caben en ninguna
              bolsa y quedarán pendientes sin bolsa.
            </p>
          )}
        {closed && (
          <dl className="grid gap-1 text-sm" aria-live="polite">
            <Fact
              label="Descontado"
              value={formatMinutes(closed.chargedMinutes)}
            />
            <Fact
              label="Sin bolsa (pendiente)"
              value={formatMinutes(closed.pendingMinutes)}
            />
            {closed.waivedMinutes > 0 && (
              <Fact
                label="Redondeo no cobrado"
                value={formatMinutes(closed.waivedMinutes)}
              />
            )}
          </dl>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          {closed ? (
            <Button onClick={finish}>Listo</Button>
          ) : (
            <Button
              disabled={isPending}
              onClick={() =>
                run(() => closeTicket({ ticketId }), setClosed, false)
              }
            >
              {isPending && (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              )}
              Cerrar y descontar horas
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  );
}
