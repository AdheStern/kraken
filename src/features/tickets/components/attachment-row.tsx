// src/features/tickets/components/attachment-row.tsx
// Un adjunto del ticket: descarga, si lo ve el cliente (con el cambio para quien trabaja el ticket) y quitarlo
// (AGENTS.md §2.6, §2.11).
"use client";

import { Download, Eye, EyeOff, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { deleteTicketAttachment } from "../actions/delete-ticket-attachment";
import { setTicketAttachmentVisibility } from "../actions/set-ticket-attachment-visibility";
import type { AttachmentView } from "../types";
import { formatDateTime } from "./ticket-dates";

type Props = {
  attachment: AttachmentView;
  canShare: boolean;
  isPending: boolean;
  run: (action: () => Promise<ActionResult<unknown>>) => unknown;
};

const sizeText = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function AttachmentRow({
  attachment: a,
  canShare,
  isPending,
  run,
}: Props) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium">{a.fileName}</span>
          {a.isPublic ? (
            <Badge variant="outline">Al cliente</Badge>
          ) : (
            <Badge variant="secondary">Interno</Badge>
          )}
        </span>
        <span className="text-xs tabular-nums text-muted-foreground">
          {sizeText(a.sizeBytes)} · {a.uploadedBy} ·{" "}
          {formatDateTime(a.createdAt)}
        </span>
      </span>
      <a
        href={`/api/tickets/attachments/${a.id}`}
        className="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
      >
        <Download className="size-4" aria-hidden="true" />
        Descargar
      </a>
      {canShare && (
        <Button
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={() =>
            run(() =>
              setTicketAttachmentVisibility({
                attachmentId: a.id,
                isPublic: !a.isPublic,
              }),
            )
          }
        >
          {a.isPublic ? (
            <EyeOff aria-hidden="true" />
          ) : (
            <Eye aria-hidden="true" />
          )}
          {a.isPublic ? "Ocultar al cliente" : "Mostrar al cliente"}
        </Button>
      )}
      {a.canDelete && (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Quitar ${a.fileName}`}
          disabled={isPending}
          onClick={() =>
            run(() => deleteTicketAttachment({ attachmentId: a.id }))
          }
        >
          <Trash2 aria-hidden="true" />
        </Button>
      )}
    </li>
  );
}
