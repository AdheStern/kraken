// src/features/tickets/components/ticket-request-dialog.tsx
// Diálogo para pedir un ticket: área, asunto, descripción y adjuntos, que se suben al enviarla y pasan al ticket que
// nazca de ella (AGENTS.md §2.6 «Solicitudes de ticket», ADR-16).
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { useForm, useFormState } from "react-hook-form";
import type { CatalogOption } from "@/components/forms/catalog-combobox";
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
import { createTicketRequest } from "../actions/create-ticket-request";
import { uploadTicketRequestAttachment } from "../actions/upload-ticket-request-attachment";
import {
  type CreateTicketRequestInput,
  createTicketRequestSchema,
} from "../schemas/ticket-request-schemas";
import { hasOversizedFiles, NewTicketFiles } from "./new-ticket-files";
import { TicketRequestFields } from "./ticket-request-fields";
import { uploadEach } from "./upload-each";

const DEFAULTS: CreateTicketRequestInput = {
  areaId: "",
  title: "",
  description: "",
};

type Props = { areas: CatalogOption[]; filesEnabled: boolean };

export function TicketRequestDialog({ areas, filesEnabled }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const form = useForm<CreateTicketRequestInput>({
    resolver: zodResolver(createTicketRequestSchema),
    defaultValues: DEFAULTS,
  });
  const { isSubmitting } = useFormState({ control: form.control });
  // TRAMPA: con Cache Components la página no se desmonta al navegar (<Activity>); sin esto, al volver el
  // diálogo sigue abierto.
  useLayoutEffect(() => () => setOpen(false), []);

  async function onSubmit(values: CreateTicketRequestInput) {
    setServerError(null);
    if (hasOversizedFiles(files))
      return setServerError("Quita los archivos de más de 20 MB.");
    const result = await createTicketRequest(values);
    if (!result.ok) return setServerError(result.error.message);
    const { requestId, number } = result.data;
    const failed = await uploadEach(files, (file) => {
      const data = new FormData();
      data.set("requestId", requestId);
      data.set("file", file);
      return uploadTicketRequestAttachment(data);
    });
    form.reset(DEFAULTS);
    setFiles([]);
    setOpen(false);
    router.refresh();
    // POR QUÉ: la solicitud ya existe; reenviarla la duplicaría. Se avisa y el archivo va en el ticket.
    if (failed.length > 0)
      window.alert(
        `La solicitud #${number} se envió, pero no se subieron: ${failed.join(", ")}. Envíalos al encargado cuando tomen el ticket.`,
      );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus aria-hidden="true" />
        Nueva solicitud
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pedir un ticket</DialogTitle>
          <DialogDescription>
            Un coordinador del área la revisa y crea el ticket. Te avisamos
            cuando lo empiecen a atender y cuando se resuelva.
          </DialogDescription>
        </DialogHeader>
        <form
          id="new-ticket-request"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid max-h-[65dvh] gap-4 overflow-y-auto px-0.5"
        >
          <TicketRequestFields form={form} areas={areas} />
          {filesEnabled && <NewTicketFiles files={files} onChange={setFiles} />}
        </form>
        {serverError && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        )}
        <DialogFooter>
          <Button
            type="submit"
            form="new-ticket-request"
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            {isSubmitting
              ? files.length > 0
                ? "Enviando y subiendo…"
                : "Enviando…"
              : "Enviar solicitud"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
