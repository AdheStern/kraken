// src/features/sales-control/components/header/header-commercial.tsx
// Secciones Orden del cliente, Cambio y Notas de la cabecera del CV.
"use client";

import { Controller, type UseFormReturn, useFormState } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CvHeaderInput } from "../../schemas/cv-header-schema";
import type { CvEditorHeader } from "../../types";
import { HeaderFx } from "./header-fx";
import { HeaderSection } from "./header-section";
import { PaymentOriginField } from "./payment-origin-field";

type Props = {
  form: UseFormReturn<CvHeaderInput>;
  disabled: boolean;
  fxLocked: boolean;
  isDraft: boolean;
  officialFxRate: string | null;
  fxAdjustment: CvEditorHeader["fxAdjustment"];
  maxFxDeviationPct: string;
};

export function HeaderCommercial({
  form,
  disabled,
  fxLocked,
  isDraft,
  officialFxRate,
  fxAdjustment,
  maxFxDeviationPct,
}: Props) {
  const { errors } = useFormState({ control: form.control });
  const { control, register } = form;

  return (
    <>
      <HeaderSection title="Orden del cliente">
        <FormField
          label="N° de OC"
          htmlFor="cv-po-number"
          error={errors.customerPoNumber?.message}
        >
          <Input
            id="cv-po-number"
            disabled={disabled}
            {...register("customerPoNumber")}
          />
        </FormField>
        <FormField
          label="Fecha de OC"
          htmlFor="cv-po-date"
          error={errors.customerPoDate?.message}
        >
          <Controller
            control={control}
            name="customerPoDate"
            render={({ field }) => (
              <DatePicker
                id="cv-po-date"
                value={field.value ?? ""}
                onChange={field.onChange}
                disabled={disabled}
                clearable
                placeholder="Sin fecha"
              />
            )}
          />
        </FormField>
        <FormField
          label="Términos de pago"
          htmlFor="cv-payment-terms"
          error={errors.paymentTerms?.message}
        >
          <Input
            id="cv-payment-terms"
            placeholder="30 días"
            disabled={disabled}
            {...register("paymentTerms")}
          />
        </FormField>
        <PaymentOriginField control={control} disabled={disabled} />
        <FormField
          label="Fecha de entrega"
          htmlFor="cv-delivery-on"
          error={errors.deliveryOn?.message}
        >
          <Controller
            control={control}
            name="deliveryOn"
            render={({ field }) => (
              <DatePicker
                id="cv-delivery-on"
                value={field.value ?? ""}
                onChange={field.onChange}
                disabled={disabled}
                clearable
                placeholder="Sin fecha"
              />
            )}
          />
        </FormField>
      </HeaderSection>

      <HeaderFx
        form={form}
        disabled={disabled}
        fxLocked={fxLocked}
        isDraft={isDraft}
        officialFxRate={officialFxRate}
        fxAdjustment={fxAdjustment}
        maxFxDeviationPct={maxFxDeviationPct}
      />

      <HeaderSection title="Notas">
        <FormField
          label="Notas aclaratorias"
          htmlFor="cv-notes"
          error={errors.notes?.message}
          className="sm:col-span-2 lg:col-span-4"
        >
          <Textarea
            id="cv-notes"
            rows={3}
            disabled={disabled}
            {...register("notes")}
          />
        </FormField>
      </HeaderSection>
    </>
  );
}
