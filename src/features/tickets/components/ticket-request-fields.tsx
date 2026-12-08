// src/features/tickets/components/ticket-request-fields.tsx
// Campos de la solicitud de ticket: el área que debe atenderla, el asunto y la descripción (AGENTS.md §2.6).
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import {
  CatalogCombobox,
  type CatalogOption,
} from "@/components/forms/catalog-combobox";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CreateTicketRequestInput } from "../schemas/ticket-request-schemas";

type Props = {
  form: UseFormReturn<CreateTicketRequestInput>;
  areas: CatalogOption[];
};

export function TicketRequestFields({ form, areas }: Props) {
  const { errors } = useFormState({ control: form.control });
  return (
    <>
      <FormField
        label="Área"
        required
        htmlFor="request-area"
        error={errors.areaId?.message}
      >
        <Controller
          control={form.control}
          name="areaId"
          render={({ field }) => (
            <CatalogCombobox
              id="request-area"
              options={areas}
              value={field.value || null}
              onChange={(id) => field.onChange(id ?? "")}
              invalid={!!errors.areaId}
              placeholder="DIMANET, DIMAHELP…"
            />
          )}
        />
      </FormField>
      <FormField
        label="Asunto"
        required
        htmlFor="request-title"
        error={errors.title?.message}
      >
        <Input
          id="request-title"
          placeholder="No puedo conectarme a la VPN"
          {...form.register("title")}
        />
      </FormField>
      <FormField
        label="Describe tu problema"
        required
        htmlFor="request-description"
        error={errors.description?.message}
      >
        <Textarea
          id="request-description"
          rows={6}
          placeholder="Qué pasa, desde cuándo, a quién afecta y qué ya intentaste."
          {...form.register("description")}
        />
      </FormField>
    </>
  );
}
