// src/features/tickets/components/incidents/post-incident-update-form.tsx
// «Publicar actualización»: queda en el incidente, va como comentario público a cada ticket abierto y avisa a los
// clientes afectados en su portal (AGENTS.md §2.6, §2.11).
"use client";

import { LoaderCircle, Send } from "lucide-react";
import { type FormEvent, useState } from "react";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { postIncidentUpdate } from "../../actions/post-incident-update";
import { useTicketAction } from "../use-ticket-action";

export function PostIncidentUpdateForm({ incidentId }: { incidentId: string }) {
  const [body, setBody] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const { run, isPending, error } = useTicketAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setNotice(null);
    await run(
      () => postIncidentUpdate({ incidentId, body }),
      (data) => {
        setBody("");
        setNotice(
          data.notAllowed.length > 0
            ? `Publicada. No se comentó en ${data.notAllowed.map((n) => `#${n}`).join(", ")}: no gestionas esos tickets.`
            : `Publicada en ${data.commented.length} ${data.commented.length === 1 ? "ticket" : "tickets"}.`,
        );
      },
    );
  }

  return (
    <form
      onSubmit={submit}
      className="kr-surface flex flex-col gap-3 rounded-xl p-4"
    >
      <FormField
        label="Nueva actualización"
        required
        htmlFor="incident-update-body"
        hint="La verán los clientes afectados: va como comentario público en cada ticket abierto y como aviso en su portal."
      >
        <Textarea
          id="incident-update-body"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="El proveedor confirmó el corte; estimamos restablecer el servicio a las 18:00."
        />
      </FormField>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <output className="text-xs text-muted-foreground">{notice}</output>
        <Button type="submit" disabled={!body.trim() || isPending}>
          {isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <Send aria-hidden="true" />
          )}
          Publicar actualización
        </Button>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </form>
  );
}
