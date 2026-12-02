// src/features/admin/components/labeled-input.tsx
// Campo de texto con su etiqueta visible, para los formularios de la administración.
"use client";

import { useId } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  // Marca la etiqueta con «*» (campo obligatorio).
  required?: boolean;
  value: string;
  onChange: (value: string) => void;
  className?: string;
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">;

export function LabeledInput({
  label,
  required,
  value,
  onChange,
  className,
  ...props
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
      <Input
        id={id}
        aria-required={required || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
    </div>
  );
}
