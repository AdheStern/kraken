// src/features/tickets/components/new-ticket-schedule-field.tsx
// «Programado para» del alta de ticket, opcional (AGENTS.md §2.6).
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import type { CreateTicketInput } from "../schemas/ticket-schemas";
import { ScheduledForField } from "./scheduled-for-field";

export function NewTicketScheduleField({
  form,
}: {
  form: UseFormReturn<CreateTicketInput>;
}) {
  const { errors } = useFormState({ control: form.control });
  return (
    <FormField
      label="Programado para (opcional)"
      htmlFor="new-ticket-scheduledFor"
      error={errors.scheduledFor?.message}
      hint="Trabajo coordinado con el cliente: el SLA cuenta desde esta fecha."
    >
      <Controller
        control={form.control}
        name="scheduledFor"
        render={({ field }) => (
          <ScheduledForField
            id="new-ticket-scheduledFor"
            value={field.value}
            onChange={field.onChange}
            invalid={!!errors.scheduledFor}
          />
        )}
      />
    </FormField>
  );
}
