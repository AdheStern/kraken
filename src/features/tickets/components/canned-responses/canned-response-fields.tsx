// src/features/tickets/components/canned-responses/canned-response-fields.tsx
// Campos de una respuesta predefinida: área, nombre, texto con la lista de variables y visibilidad por defecto.
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionSelect, type SelectOption } from "@/components/ui/option-select";
import { Textarea } from "@/components/ui/textarea";
import { CANNED_RESPONSE_VARIABLES } from "@/domain/tickets/fill-canned-response";
import type { CannedResponseInput } from "../../schemas/canned-response-schemas";

const VARIABLES_HINT = `Variables: ${CANNED_RESPONSE_VARIABLES.map((v) => `{{${v}}}`).join(" · ")}. Se reemplazan con los datos del ticket al elegirla.`;

type Props = {
  form: UseFormReturn<CannedResponseInput>;
  areas: SelectOption[];
};

export function CannedResponseFields({ form, areas }: Props) {
  const { errors } = useFormState({ control: form.control });
  return (
    <>
      <FormField
        label="Área"
        required
        htmlFor="canned-area"
        error={errors.areaId?.message}
      >
        <Controller
          control={form.control}
          name="areaId"
          render={({ field }) => (
            <OptionSelect
              id="canned-area"
              value={field.value || null}
              options={areas}
              onValueChange={(v) => field.onChange(v ?? "")}
              placeholder="Elige el área"
            />
          )}
        />
      </FormField>
      <FormField
        label="Nombre de la respuesta"
        required
        htmlFor="canned-name"
        error={errors.name?.message}
        hint="Así se elige al comentar el ticket."
      >
        <Input
          id="canned-name"
          placeholder="Pedido recibido"
          {...form.register("name")}
        />
      </FormField>
      <FormField
        label="Texto"
        required
        htmlFor="canned-body"
        error={errors.body?.message}
        hint={VARIABLES_HINT}
        className="sm:col-span-2"
      >
        <Textarea
          id="canned-body"
          rows={6}
          placeholder="Hola, {{cliente}}: recibimos tu pedido del ticket {{numero}} y lo atiende {{encargado}}."
          {...form.register("body")}
        />
      </FormField>
      <Controller
        control={form.control}
        name="isPublic"
        render={({ field }) => (
          <Label className="flex items-center gap-2 text-sm font-normal sm:col-span-2">
            <Checkbox
              checked={field.value}
              onCheckedChange={(checked) => field.onChange(checked === true)}
            />
            Respuesta al cliente por defecto (se puede cambiar al comentar)
          </Label>
        )}
      />
    </>
  );
}
