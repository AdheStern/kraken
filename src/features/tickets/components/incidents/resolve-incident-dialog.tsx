// src/features/tickets/components/incidents/resolve-incident-dialog.tsx
// «Resolver incidente»: pide el resumen y anticipa qué tickets pasan a RESUELTO y cuáles se omiten y por qué. Nunca
// cierra tickets: cerrar sigue siendo ticket por ticket (AGENTS.md §2.6, §8).
"use client";

import { CircleCheck, LoaderCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { resolveMajorIncident } from "../../actions/resolve-major-incident";
import { SKIP_REASON_LABELS } from "../../incident-labels";
import type { IncidentResolutionPreview } from "../../incident-types";
import { useTicketAction } from "../use-ticket-action";

type Props = { incidentId: string; preview: IncidentResolutionPreview };

export function ResolveIncidentDialog({ incidentId, preview }: Props) {
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState("");
  const { run, isPending, error } = useTicketAction();
  const count = preview.resolve.length;

  async function submit() {
    if (await run(() => resolveMajorIncident({ incidentId, summary })))
      setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <CircleCheck aria-hidden="true" />
        Resolver incidente
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Resolver el incidente</DialogTitle>
          <DialogDescription>
            El resumen va como comentario público a cada ticket abierto. Los
            tickets quedan resueltos, no cerrados: los clientes con portal dan
            su conformidad y DIMA cierra cada uno como siempre.
          </DialogDescription>
        </DialogHeader>
        <FormField
          label="Resumen de la resolución"
          required
          htmlFor="incident-summary"
        >
          <Textarea
            id="incident-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="El proveedor restableció la fibra a las 17:40; el servicio está normal."
          />
        </FormField>
        <div className="rounded-lg bg-muted/40 p-3 text-sm">
          <p>
            {count === 0
              ? "Ningún ticket pasará a resuelto."
              : `${count} ${count === 1 ? "ticket pasará" : "tickets pasarán"} a resuelto: ${preview.resolve.map((n) => `#${n}`).join(", ")}.`}
          </p>
          {preview.skipped.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-muted-foreground">
              {preview.skipped.map((s) => (
                <li key={s.number}>
                  #{s.number} se omite: {SKIP_REASON_LABELS[s.reason]}.
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <DialogFooter>
          <Button onClick={submit} disabled={!summary.trim() || isPending}>
            {isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Resolver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
