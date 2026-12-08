// src/features/tickets/components/attachments-panel.tsx
// Adjuntos del ticket: subir (hasta 20 MB, internos salvo que se marquen para el cliente), descargar con authz y
// quitar los propios mientras el ticket esté abierto (AGENTS.md §2.6, §2.11, §5 "Detalle del ticket", ADR-16).
"use client";

import { LoaderCircle, Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { uploadTicketAttachment } from "../actions/upload-ticket-attachment";
import type { AttachmentView } from "../types";
import { AttachmentRow } from "./attachment-row";
import { useTicketAction } from "./use-ticket-action";

type Props = {
  ticketId: string;
  attachments: AttachmentView[];
  canAttach: boolean;
  canShare: boolean;
  filesEnabled: boolean;
};

export function AttachmentsPanel({
  ticketId,
  attachments,
  canAttach,
  canShare,
  filesEnabled,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { run, isPending, error } = useTicketAction();
  const [isPublic, setIsPublic] = useState(false);

  async function upload(file: File) {
    const form = new FormData();
    form.set("ticketId", ticketId);
    form.set("file", file);
    form.set("isPublic", String(isPublic));
    await run(() => uploadTicketAttachment(form));
    if (input.current) input.current.value = "";
  }

  return (
    <div className="flex flex-col gap-4">
      {canAttach && filesEnabled && (
        <div className="kr-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
          <div className="grid gap-1.5">
            <p className="text-sm text-muted-foreground">
              Capturas, configuraciones o actas, hasta 20 MB por archivo.
            </p>
            <Label className="flex items-center gap-2 font-normal">
              <Checkbox
                checked={isPublic}
                onCheckedChange={(checked) => setIsPublic(checked === true)}
              />
              Visible para el cliente
            </Label>
          </div>
          <input
            ref={input}
            type="file"
            className="sr-only"
            id="ticket-file"
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
          <Button onClick={() => input.current?.click()} disabled={isPending}>
            {isPending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <Paperclip aria-hidden="true" />
            )}
            {isPending ? "Subiendo…" : "Subir archivo"}
          </Button>
        </div>
      )}
      {!filesEnabled && (
        <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          Los adjuntos no están configurados. Pide al administrador que conecte
          la biblioteca de SharePoint.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {attachments.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Sin adjuntos. Sube aquí lo que el equipo necesite para atender el
          ticket.
        </p>
      ) : (
        <ul className="kr-solid divide-y divide-border/60 rounded-xl">
          {attachments.map((a) => (
            <AttachmentRow
              key={a.id}
              attachment={a}
              canShare={canShare}
              isPending={isPending}
              run={run}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
