// src/features/tickets/components/request-attachment-links.tsx
// Adjuntos de una solicitud de ticket como enlaces de descarga (AGENTS.md §2.6 «Solicitudes de ticket», ADR-16).
import { Paperclip } from "lucide-react";
import type { RequestAttachmentView } from "../queries/list-my-ticket-requests";

export function RequestAttachmentLinks({
  attachments,
}: {
  attachments: RequestAttachmentView[];
}) {
  if (attachments.length === 0) return null;
  return (
    <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {attachments.map((a) => (
        <li key={a.id} className="min-w-0 max-w-full">
          <a
            href={`/api/tickets/attachments/${a.id}`}
            className="inline-flex max-w-full items-center gap-1 text-primary underline-offset-2 hover:underline"
          >
            <Paperclip className="size-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{a.fileName}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
