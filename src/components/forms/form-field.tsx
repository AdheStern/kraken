// src/components/forms/form-field.tsx
// Etiqueta, control, ayuda y error de un campo de formulario, enlazados para lectores de pantalla.
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { RequiredMark } from "./required-mark";

type Props = {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  // La etiqueta queda solo para lectores de pantalla (filas de una lista con un título común).
  hideLabel?: boolean;
  // Marca la etiqueta con «*»: el campo es obligatorio según su schema.
  required?: boolean;
  className?: string;
  children: ReactNode;
};

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  hideLabel,
  required,
  className,
  children,
}: Props) {
  return (
    <div className={`grid content-start gap-1.5 ${className ?? ""}`}>
      <Label
        htmlFor={htmlFor}
        className={hideLabel ? "sr-only" : "text-[13px] text-muted-foreground"}
      >
        <span>
          {label}
          {required && <RequiredMark />}
        </span>
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
