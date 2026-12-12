// src/features/tickets/components/sla-breach-cause-dialog.tsx
// Indica, cambia o quita por qué se incumplió un SLA del ticket (AGENTS.md §2.7, decisión 2026-12-12).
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
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { setSlaBreachCause } from "@/features/sla/actions/set-sla-breach-cause";
import {
  BREACH_CAUSE_LABELS,
  BREACH_CAUSES,
} from "@/features/sla/sla-breach-labels";
import type { SlaBadgeData } from "@/features/sla/types";
import type { SlaBreachCause, SlaKind } from "@/generated/prisma/enums";
import { useTicketAction } from "./use-ticket-action";

const KIND_TEXT: Record<SlaKind, string> = {
  PRIMERA_RESPUESTA: "la primera respuesta",
  RESOLUCION: "la resolución",
};
const OPTIONS = BREACH_CAUSES.map((id) => ({
  id,
  label: BREACH_CAUSE_LABELS[id],
}));

type Props = { ticketId: string; sla: SlaBadgeData };

export function SlaBreachCauseDialog({ ticketId, sla }: Props) {
  const [open, setOpen] = useState(false);
  const [cause, setCause] = useState<SlaBreachCause | null>(
    sla.breach?.cause ?? null,
  );
  const [note, setNote] = useState(sla.breach?.note ?? "");
  const { run, isPending, error } = useTicketAction();
  const save = (next: SlaBreachCause | null) =>
    run(() =>
      setSlaBreachCause({ ticketId, kind: sla.kind, cause: next, note }),
    ).then((ok) => ok && setOpen(false));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button size="xs" variant={sla.breach ? "ghost" : "outline"} />}
      >
        {sla.breach ? "Cambiar motivo" : "Indicar motivo"}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            ¿Por qué se incumplió {KIND_TEXT[sla.kind]}?
          </DialogTitle>
          <DialogDescription>
            El motivo alimenta «Causas de incumplimiento» del tablero de
            operación. No cambia la medición del SLA.
          </DialogDescription>
        </DialogHeader>
        <OptionSelect
          id={`breach-cause-${sla.kind}`}
          aria-label="Motivo"
          value={cause}
          options={OPTIONS}
          placeholder="Elige el motivo"
          onValueChange={(v) => setCause(v as SlaBreachCause | null)}
        />
        <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
          {cause === "OTRA" ? "Motivo *" : "Nota (opcional)"}
          <Textarea
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Qué pasó, en una o dos líneas"
          />
        </Label>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          {sla.breach && (
            <Button
              variant="ghost"
              disabled={isPending}
              onClick={() => save(null)}
            >
              Quitar motivo
            </Button>
          )}
          <Button
            disabled={isPending || !cause || (cause === "OTRA" && !note.trim())}
            onClick={() => save(cause)}
          >
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
