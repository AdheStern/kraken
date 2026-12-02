// src/features/admin/components/labeled-select.tsx
// Selector con su etiqueta visible, para los formularios de la administración. "" es "sin valor".
"use client";

import { useId } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Label } from "@/components/ui/label";
import { OptionSelect } from "@/components/ui/option-select";
import { cn } from "@/lib/utils";
import type { CatalogOption } from "../types";

type Props = {
  label: string;
  // Marca la etiqueta con «*» (campo obligatorio).
  required?: boolean;
  value: string;
  options: CatalogOption[];
  onChange: (value: string) => void;
  emptyLabel?: string;
  className?: string;
};

export function LabeledSelect({
  label,
  required,
  value,
  options,
  onChange,
  emptyLabel,
  className,
}: Props) {
  const id = useId();
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id}>
        <span>
          {label}
          {required && <RequiredMark />}
        </span>
      </Label>
      <OptionSelect
        id={id}
        value={value || null}
        options={options}
        emptyLabel={emptyLabel}
        onValueChange={(next) => onChange(next ?? "")}
      />
    </div>
  );
}
