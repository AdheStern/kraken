// src/features/sales-control/components/header/header-fx.tsx
// Sección Cambio de la cabecera del CV: TC de costo y de venta, TC oficial de referencia, aviso de desvío y el
// último ajuste de Administración, que lo cambia en cualquier estado (AGENTS.md §2.2 y §2.3, decisión 2026-12-02).
"use client";

import Decimal from "decimal.js";
import { History, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { type UseFormReturn, useFormState, useWatch } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { isFxRateDeviating } from "@/domain/pricing/fx-deviation";
import { withDecimalPoint } from "@/lib/decimal-point-input";
import type { CvHeaderInput } from "../../schemas/cv-header-schema";
import type { CvEditorHeader } from "../../types";
import { HeaderSection } from "./header-section";

type Props = {
  form: UseFormReturn<CvHeaderInput>;
  disabled: boolean;
  // REGLA: fuera del borrador los TC se ven pero no cambian, salvo para Administración (§2.3).
  fxLocked: boolean;
  isDraft: boolean;
  officialFxRate: string | null;
  fxAdjustment: CvEditorHeader["fxAdjustment"];
  maxFxDeviationPct: string;
};

const dateTime = new Intl.DateTimeFormat("es-BO", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/La_Paz",
});

export function HeaderFx({ form, disabled, fxLocked, ...props }: Props) {
  const { control, register } = form;
  const { errors, dirtyFields } = useFormState({ control });
  // TRAMPA: con el React Compiler, form.watch() no vuelve a renderizar; useWatch sí.
  const [costFxRate, saleFxRate] = useWatch({
    control,
    name: ["costFxRate", "saleFxRate"],
  });
  const deviates = (rate: string) =>
    props.officialFxRate !== null &&
    /^\d+(\.\d+)?$/.test(rate) &&
    isFxRateDeviating(
      new Decimal(rate),
      new Decimal(props.officialFxRate),
      new Decimal(props.maxFxDeviationPct),
    );
  const isAdjusting =
    !props.isDraft && (dirtyFields.costFxRate || dirtyFields.saleFxRate);
  const rateInput = (name: "costFxRate" | "saleFxRate", id: string) => (
    <Input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      className="tabular-nums"
      disabled={disabled}
      // TRAMPA: readOnly y no disabled; react-hook-form no envía los campos deshabilitados.
      readOnly={fxLocked}
      {...withDecimalPoint(register(name))}
    />
  );

  return (
    <HeaderSection title="Cambio">
      <FormField
        label="TC de costo"
        required={!fxLocked}
        htmlFor="cv-cost-fx"
        error={errors.costFxRate?.message}
      >
        {rateInput("costFxRate", "cv-cost-fx")}
      </FormField>
      <FormField
        label="TC de venta"
        required={!fxLocked}
        htmlFor="cv-sale-fx"
        error={errors.saleFxRate?.message}
      >
        {rateInput("saleFxRate", "cv-sale-fx")}
      </FormField>
      <FormField
        label="TC oficial BCB"
        htmlFor="cv-official-fx"
        hint="Referencia guardada al crear el CV."
      >
        <Input
          id="cv-official-fx"
          value={props.officialFxRate ?? "Sin dato"}
          readOnly
          disabled
          className="tabular-nums"
        />
      </FormField>
      {(deviates(costFxRate) || deviates(saleFxRate)) && (
        <Note>
          El TC ingresado se aleja más de {props.maxFxDeviationPct}% del
          oficial. Revísalo antes de enviar.
        </Note>
      )}
      {isAdjusting && (
        <Note>
          Vas a ajustar el TC de una versión que ya no es borrador: cambian sus
          montos en Bs. El ajuste queda con tu nombre y la hora al guardar.
        </Note>
      )}
      {props.fxAdjustment && (
        <p className="flex items-center gap-1.5 self-end text-xs text-muted-foreground sm:col-span-2">
          <History className="size-3.5 shrink-0" aria-hidden="true" />
          TC ajustado por {props.fxAdjustment.byName} el{" "}
          {dateTime.format(new Date(props.fxAdjustment.at))}
        </p>
      )}
    </HeaderSection>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 self-end rounded-lg bg-warning/12 px-3 py-2 text-xs text-warning">
      <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
