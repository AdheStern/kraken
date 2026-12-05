// src/features/assets/components/asset-main-fields.tsx
// Datos del equipo en el alta: categoría, ciudad del almacén, marca, modelo, serial, capacidad (si su tipo la
// lleva), compra y garantía (AGENTS.md §2.12). Cambiar la categoría rearma las piezas: una fila por cada ranura de la nueva.
"use client";

import {
  Controller,
  type UseFormReturn,
  useFormState,
  useWatch,
} from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { CameraScanDialog } from "@/components/scan/camera-scan-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";
import type { AssetFormOptions } from "../types";

type Props = {
  form: UseFormReturn<RegisterAssetInput>;
  options: AssetFormOptions;
  hasCapacity: boolean;
  // Marca leída por el script que no está en el catálogo.
  scannedBrand?: string | null;
};

export function AssetMainFields({
  form,
  options,
  hasCapacity,
  scannedBrand,
}: Props) {
  const { errors } = useFormState({ control: form.control });
  const brandId = useWatch({ control: form.control, name: "brandId" });
  const choice = (
    name: "categoryId" | "cityId" | "brandId",
    label: string,
    choices: { id: string; label: string }[],
    hint?: string,
  ) => (
    <FormField
      label={label}
      required={name !== "brandId"}
      hint={hint}
      htmlFor={`asset-${name}`}
      error={errors[name]?.message}
    >
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <OptionSelect
            id={`asset-${name}`}
            value={field.value || null}
            options={choices}
            emptyLabel={name === "brandId" ? "Sin marca" : undefined}
            onValueChange={(v) => {
              field.onChange(name === "brandId" ? v : (v ?? ""));
              if (name === "categoryId")
                form.setValue("components", toPieceRows(options, v));
            }}
          />
        )}
      />
    </FormField>
  );
  const text = (
    name: "model" | "serial",
    label: string,
    placeholder: string,
  ) => (
    <FormField
      label={label}
      htmlFor={`asset-${name}`}
      error={errors[name]?.message}
    >
      <Input
        id={`asset-${name}`}
        placeholder={placeholder}
        {...form.register(name)}
      />
    </FormField>
  );
  const date = (name: "purchasedOn" | "warrantyUntil", label: string) => (
    <FormField
      label={label}
      htmlFor={`asset-${name}`}
      error={errors[name]?.message}
    >
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <DatePicker
            id={`asset-${name}`}
            value={field.value ?? ""}
            onChange={(v) => field.onChange(v || null)}
            clearable
          />
        )}
      />
    </FormField>
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {choice("categoryId", "Categoría", options.categories)}
      {choice(
        "cityId",
        "Ciudad",
        options.cities,
        "Entra al almacén general de activos de esa ciudad y lleva su etiqueta.",
      )}
      {choice(
        "brandId",
        "Marca",
        options.brands,
        scannedBrand && !brandId
          ? `Leída: «${scannedBrand}», no está en el catálogo. Elige la que corresponde o pide al administrador del sistema que la agregue.`
          : "Del catálogo de tecnologías; si falta, pídela al administrador del sistema.",
      )}
      {text("model", "Modelo", "Latitude 5440")}
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          {text("serial", "Serial del fabricante", "5CG1234XYZ")}
        </div>
        <CameraScanDialog
          once
          label="Leer el serial con la cámara"
          triggerClassName="h-9 px-3"
          onScan={(value) => {
            form.setValue("serial", value.trim(), { shouldDirty: true });
            return { ok: true, message: `Serial leído: ${value}` };
          }}
        />
      </div>
      {hasCapacity && (
        <FormField
          label="Capacidad (GB)"
          htmlFor="asset-capacityGb"
          error={errors.capacityGb?.message}
        >
          <Input
            id="asset-capacityGb"
            type="number"
            inputMode="numeric"
            min={1}
            placeholder="64"
            {...form.register("capacityGb", {
              setValueAs: (v) => (v === "" || v === null ? null : Number(v)),
            })}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {date("purchasedOn", "Fecha de compra")}
        {date("warrantyUntil", "Garantía hasta")}
      </div>
    </div>
  );
}

// Una fila vacía por ranura de la categoría elegida; las que queden vacías no se guardan.
function toPieceRows(options: AssetFormOptions, categoryId: string | null) {
  const category = options.categories.find((c) => c.id === categoryId);
  return (category?.slots ?? []).map((slot) => ({
    componentTypeId: slot.componentTypeId,
    brandId: null,
    model: "",
    capacityGb: null,
    serial: "",
  }));
}
