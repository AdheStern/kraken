// src/features/tickets/components/canned-responses/canned-response-form.tsx
// Alta y edición de una respuesta predefinida en Administración: área, nombre, texto con variables y si va al
// cliente por defecto (AGENTS.md §2.6). Al guardar vuelve a la lista.
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useFormState } from "react-hook-form";
import { Button } from "@/components/ui/button";
import type { SelectOption } from "@/components/ui/option-select";
import { upsertCannedResponse } from "../../actions/upsert-canned-response";
import {
  type CannedResponseInput,
  cannedResponseSchema,
} from "../../schemas/canned-response-schemas";
import { CannedResponseFields } from "./canned-response-fields";

const LIST = "/admin/respuestas-predefinidas";

type Props = { areas: SelectOption[]; initial: CannedResponseInput | null };

export function CannedResponseForm({ areas, initial }: Props) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<CannedResponseInput>({
    resolver: zodResolver(cannedResponseSchema),
    defaultValues: initial ?? {
      id: null,
      areaId: areas.length === 1 ? areas[0].id : "",
      name: "",
      body: "",
      isPublic: true,
    },
  });
  const { isSubmitting } = useFormState({ control: form.control });

  async function onSubmit(values: CannedResponseInput) {
    setServerError(null);
    const result = await upsertCannedResponse(values);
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
      <CannedResponseFields form={form} areas={areas} />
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
          Guardar respuesta
        </Button>
      </div>
    </form>
  );
}
