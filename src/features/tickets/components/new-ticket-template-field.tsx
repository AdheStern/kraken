// src/features/tickets/components/new-ticket-template-field.tsx
// Plantilla opcional del alta de ticket: suma su área, fija la prioridad, llena título y descripción si están vacíos
// y anticipa las subtareas que se crearán sin asignar (AGENTS.md §2.6; decisión 2026-12-09).
"use client";

import { Controller, type UseFormReturn, useWatch } from "react-hook-form";
import { CatalogCombobox } from "@/components/forms/catalog-combobox";
import { FormField } from "@/components/forms/form-field";
import type { TemplateChoice } from "../queries/list-template-choices";
import type { CreateTicketInput } from "../schemas/ticket-schemas";

type Props = {
  form: UseFormReturn<CreateTicketInput>;
  templates: TemplateChoice[];
};

export function NewTicketTemplateField({ form, templates }: Props) {
  // TRAMPA: con el React Compiler, form.watch() no vuelve a renderizar; useWatch sí.
  const templateId = useWatch({ control: form.control, name: "templateId" });
  const chosen = templates.find((t) => t.id === templateId);

  // POR QUÉ: no pisa lo escrito ni lo que trae una solicitud; el área se suma a las elegidas.
  const apply = (template: TemplateChoice) => {
    const { areaIds, title, description } = form.getValues();
    if (!areaIds.includes(template.areaId))
      form.setValue("areaIds", [...areaIds, template.areaId]);
    form.setValue("priority", template.priority);
    if (!title.trim()) form.setValue("title", template.title);
    if (!description.trim() && template.description)
      form.setValue("description", template.description);
  };

  return (
    <FormField
      label="Plantilla (opcional)"
      htmlFor="new-ticket-template"
      className="sm:col-span-2"
      hint={
        chosen
          ? `Se crearán ${chosen.subtasks.length} subtareas sin asignar: ${chosen.subtasks.join(" · ")}`
          : "Para los trabajos que se repiten: prellena el ticket y crea sus subtareas."
      }
    >
      <Controller
        control={form.control}
        name="templateId"
        render={({ field }) => (
          <CatalogCombobox
            id="new-ticket-template"
            options={templates}
            value={field.value ?? null}
            clearable
            onChange={(id) => {
              field.onChange(id);
              const template = templates.find((t) => t.id === id);
              if (template) apply(template);
            }}
            placeholder="Nombre de la plantilla o área"
          />
        )}
      />
    </FormField>
  );
}
