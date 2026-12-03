// src/features/assets/components/it-profile-fields.tsx
// Ficha de TI de un equipo: nombre, sistema operativo, dominio, cifrado y antivirus (AGENTS.md §2.12). Lo que trae
// Intune o Entra se muestra de solo lectura.
"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { OptionSelect } from "@/components/ui/option-select";
import type { ReadOnlyProfileField } from "@/domain/assets/device-sync/read-only-profile-fields";
import type { RegisterAssetInput } from "../schemas/register-asset-schema";

type Props = {
  form: UseFormReturn<RegisterAssetInput>;
  readOnly?: readonly ReadOnlyProfileField[];
  // Por qué no se editan los campos bloqueados; va bajo el título.
  readOnlyHint?: string;
};

type TextName =
  | "hostname"
  | "operatingSystem"
  | "osVersion"
  | "domain"
  | "antivirus";

const YES_NO = [
  { id: "SI", label: "Sí" },
  { id: "NO", label: "No" },
];

export function ItProfileFields({ form, readOnly = [], readOnlyHint }: Props) {
  const locked = (name: string) =>
    (readOnly as readonly string[]).includes(name);
  // TRAMPA: readOnly y no disabled: react-hook-form entrega undefined por un campo disabled.
  const text = (name: TextName, label: string, placeholder: string) => (
    <FormField label={label} htmlFor={`it-${name}`}>
      <Input
        id={`it-${name}`}
        placeholder={placeholder}
        readOnly={locked(name)}
        {...form.register(`itProfile.${name}`)}
      />
    </FormField>
  );
  const yesNo = (name: "isDomainJoined" | "isDiskEncrypted", label: string) => (
    <FormField label={label} htmlFor={`it-${name}`}>
      <Controller
        control={form.control}
        name={`itProfile.${name}`}
        render={({ field }) => (
          <OptionSelect
            id={`it-${name}`}
            value={field.value == null ? null : field.value ? "SI" : "NO"}
            options={YES_NO}
            emptyLabel="Sin dato"
            disabled={locked(name)}
            onValueChange={(v) =>
              field.onChange(v === null ? null : v === "SI")
            }
          />
        )}
      />
    </FormField>
  );

  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-1 text-sm font-medium">Ficha de TI</legend>
      {readOnly.length > 0 && readOnlyHint && (
        <p className="text-xs text-muted-foreground sm:col-span-2">
          {readOnlyHint}
        </p>
      )}
      {text("hostname", "Nombre del equipo", "LP-ANA-01")}
      {text("operatingSystem", "Sistema operativo", "Windows 11 Pro")}
      {text("osVersion", "Versión", "24H2")}
      {text("antivirus", "Antivirus", "FortiClient")}
      {yesNo("isDomainJoined", "En dominio")}
      {text("domain", "Dominio", "dima.local")}
      {yesNo("isDiskEncrypted", "Disco cifrado")}
    </fieldset>
  );
}
