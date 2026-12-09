// src/features/tickets/components/templates/ticket-template-form.tsx
// Alta y edición de una plantilla de ticket en Administración: área, nombre, título y prioridad sugeridos,
// descripción guía y sus subtareas en orden (AGENTS.md §2.6). Al guardar vuelve a la lista.
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFormState } from "react-hook-form";
import { Button } from "@/components/ui/button";
import type { SelectOption } from "@/components/ui/option-select";
import { upsertTicketTemplate } from "../../actions/upsert-ticket-template";
import {
  type TicketTemplateInput,
  ticketTemplateSchema,
} from "../../schemas/ticket-template-schemas";
import { TemplateSubtaskList } from "./template-subtask-list";
import { TicketTemplateFields } from "./ticket-template-fields";

const LIST = "/admin/plantillas-ticket";

type Props = { areas: SelectOption[]; initial: TicketTemplateInput | null };

export function TicketTemplateForm({ areas, initial }: Props) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<TicketTemplateInput>({
    resolver: zodResolver(ticketTemplateSchema),
    defaultValues: initial ?? {
      id: null,
      areaId: areas.length === 1 ? areas[0].id : "",
      name: "",
      title: "",
      description: "",
      priority: "MEDIA",
      subtasks: [{ title: "" }],
    },
  });
  const { isSubmitting } = useFormState({ control: form.control });

  async function onSubmit(values: TicketTemplateInput) {
    setServerError(null);
    const result = await upsertTicketTemplate(values);
    if (!result.ok) return setServerError(result.error.message);
    router.push(LIST);
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="kr-surface grid gap-4 rounded-xl p-4 sm:grid-cols-2 sm:p-6"
      noValidate
    >
      <TicketTemplateFields form={form} areas={areas} />
      <TemplateSubtaskList form={form} />
      {serverError && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {serverError}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(LIST)}
        >
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          )}
          Guardar plantilla
        </Button>
      </div>
    </form>
  );
}
