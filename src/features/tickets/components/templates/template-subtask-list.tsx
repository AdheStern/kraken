// src/features/tickets/components/templates/template-subtask-list.tsx
// Subtareas de una plantilla de ticket en su orden: agregar, quitar, subir y bajar (AGENTS.md §2.6).
"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  type UseFormReturn,
  useFieldArray,
  useFormState,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MAX_TEMPLATE_SUBTASKS,
  type TicketTemplateInput,
} from "../../schemas/ticket-template-schemas";

export function TemplateSubtaskList({
  form,
}: {
  form: UseFormReturn<TicketTemplateInput>;
}) {
  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "subtasks",
  });
  const { errors } = useFormState({ control: form.control });
  const listError = errors.subtasks?.message ?? errors.subtasks?.root?.message;
  return (
    <fieldset className="grid gap-2 sm:col-span-2">
      <legend className="mb-1.5 text-[13px] text-muted-foreground">
        Subtareas, en el orden en que se crearán
      </legend>
      {fields.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Sin subtareas: la plantilla solo prellena el alta.
        </p>
      )}
      <ol className="grid gap-2">
        {fields.map((field, index) => (
          <li key={field.id} className="grid gap-1">
            <div className="flex items-center gap-2">
              <span className="w-6 text-right text-sm text-muted-foreground tabular-nums">
                {index + 1}.
              </span>
              <Input
                aria-label={`Subtarea ${index + 1}`}
                aria-invalid={!!errors.subtasks?.[index]?.title}
                placeholder="Relevamiento con el cliente"
                {...form.register(`subtasks.${index}.title`)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Subir la subtarea ${index + 1}`}
                disabled={index === 0}
                onClick={() => move(index, index - 1)}
              >
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Bajar la subtarea ${index + 1}`}
                disabled={index === fields.length - 1}
                onClick={() => move(index, index + 1)}
              >
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Quitar la subtarea ${index + 1}`}
                onClick={() => remove(index)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
            {errors.subtasks?.[index]?.title && (
              <p className="pl-8 text-xs text-destructive">
                {errors.subtasks[index].title.message}
              </p>
            )}
          </li>
        ))}
      </ol>
      {listError && <p className="text-xs text-destructive">{listError}</p>}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit"
        disabled={fields.length >= MAX_TEMPLATE_SUBTASKS}
        onClick={() => append({ title: "" })}
      >
        <Plus aria-hidden="true" />
        Agregar subtarea
      </Button>
    </fieldset>
  );
}
