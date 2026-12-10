// src/features/tickets/components/incidents/incident-form-fields.tsx
// Campos del incidente mayor: título, áreas, prioridad, tecnología, descripción pública y notas internas
// (AGENTS.md §2.6, decisión 2026-12-10).
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { CatalogMultiCombobox } from "@/components/forms/catalog-multi-combobox";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import type { IncidentFormOptions } from "../../queries/get-incident-form-options";
import type { MajorIncidentInput } from "../../schemas/major-incident-schemas";
import { PRIORITY_LABELS } from "../../ticket-labels";

const PRIORITIES = Object.entries(PRIORITY_LABELS).map(([id, label]) => ({
  id,
  label,
}));

type Props = {
  form: UseFormReturn<MajorIncidentInput>;
  options: Pick<IncidentFormOptions, "areas" | "technologies">;
};

export function IncidentFormFields({ form, options }: Props) {
  const { errors } = useFormState({ control: form.control });
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label="Título"
        required
        htmlFor="incident-title"
        error={errors.title?.message}
        className="sm:col-span-2"
      >
        <Input
          id="incident-title"
          placeholder="Caída del servicio de correo en la nube"
          {...form.register("title")}
        />
      </FormField>
      <FormField
        label="Áreas"
        required
        htmlFor="incident-areas"
        error={errors.areaIds?.message}
      >
        <Controller
          control={form.control}
          name="areaIds"
          render={({ field }) => (
            <CatalogMultiCombobox
              id="incident-areas"
              options={options.areas}
              value={field.value}
              onChange={field.onChange}
              invalid={!!errors.areaIds}
              placeholder="DIMANET…"
            />
          )}
        />
      </FormField>
      <FormField label="Prioridad" required htmlFor="incident-priority">
        <Controller
          control={form.control}
          name="priority"
          render={({ field }) => (
            <OptionSelect
              id="incident-priority"
              value={field.value}
              options={PRIORITIES}
              onValueChange={(v) => v && field.onChange(v)}
            />
          )}
        />
      </FormField>
      <FormField label="Tecnología" htmlFor="incident-technology">
        <Controller
          control={form.control}
          name="technologyId"
          render={({ field }) => (
            <OptionSelect
              id="incident-technology"
              value={field.value}
              options={options.technologies}
              emptyLabel="Sin tecnología"
              onValueChange={(v) => field.onChange(v || null)}
            />
          )}
        />
      </FormField>
      <FormField
        label="Descripción para los clientes"
        required
        htmlFor="incident-public"
        error={errors.publicDescription?.message}
        className="sm:col-span-2"
      >
        <Textarea
          id="incident-public"
          rows={3}
          placeholder="Qué falla y qué notan los usuarios. La ven los clientes afectados en su portal."
          {...form.register("publicDescription")}
        />
      </FormField>
      <FormField
        label="Notas internas"
        htmlFor="incident-notes"
        error={errors.internalNotes?.message}
        className="sm:col-span-2"
      >
        <Textarea
          id="incident-notes"
          rows={2}
          placeholder="Causa, proveedor, contactos. Solo las ve DIMA."
          {...form.register("internalNotes")}
        />
      </FormField>
    </div>
  );
}
