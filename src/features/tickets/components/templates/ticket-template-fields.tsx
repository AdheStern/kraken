// src/features/tickets/components/templates/ticket-template-fields.tsx
// Campos de cabecera de una plantilla de ticket: área, nombre, título y prioridad sugeridos y descripción guía.
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { OptionSelect, type SelectOption } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import type { TicketTemplateInput } from "../../schemas/ticket-template-schemas";
import { PRIORITY_LABELS } from "../../ticket-labels";

const PRIORITIES = Object.entries(PRIORITY_LABELS).map(([id, label]) => ({
  id,
  label,
}));

type Props = {
  form: UseFormReturn<TicketTemplateInput>;
  areas: SelectOption[];
};

export function TicketTemplateFields({ form, areas }: Props) {
  const { errors } = useFormState({ control: form.control });
  return (
    <>
      <FormField
        label="Área"
        required
        htmlFor="template-area"
        error={errors.areaId?.message}
      >
        <Controller
          control={form.control}
          name="areaId"
          render={({ field }) => (
            <OptionSelect
              id="template-area"
              value={field.value || null}
              options={areas}
              onValueChange={(v) => field.onChange(v ?? "")}
              placeholder="Elige el área"
            />
          )}
        />
      </FormField>
      <FormField
        label="Nombre de la plantilla"
        required
        htmlFor="template-name"
        error={errors.name?.message}
        hint="Así se elige al crear el ticket."
      >
        <Input
          id="template-name"
          placeholder="Instalación de firewall"
          {...form.register("name")}
        />
      </FormField>
      <FormField
        label="Título sugerido del ticket"
        required
        htmlFor="template-title"
        error={errors.title?.message}
      >
        <Input
          id="template-title"
          placeholder="Instalación de firewall en sede central"
          {...form.register("title")}
        />
      </FormField>
      <FormField
        label="Prioridad sugerida"
        required
        htmlFor="template-priority"
      >
        <Controller
          control={form.control}
          name="priority"
          render={({ field }) => (
            <OptionSelect
              id="template-priority"
              value={field.value}
              options={PRIORITIES}
              onValueChange={(v) => v && field.onChange(v)}
            />
          )}
        />
      </FormField>
      <FormField
        label="Descripción guía (opcional)"
        htmlFor="template-description"
        error={errors.description?.message}
        hint="Qué pedir o revisar con el cliente; quien crea el ticket la completa."
        className="sm:col-span-2"
      >
        <Textarea
          id="template-description"
          rows={4}
          {...form.register("description")}
        />
      </FormField>
    </>
  );
}
