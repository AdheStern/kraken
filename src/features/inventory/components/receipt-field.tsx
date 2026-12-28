// src/features/inventory/components/receipt-field.tsx
// Etiqueta y campo de la línea de un ingreso, con la marca de obligatorio.
import type { ReactNode } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Label } from "@/components/ui/label";

export function ReceiptField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <Label className="grid gap-1.5 text-[13px] font-normal text-muted-foreground">
      <span>
        {label}
        {required && <RequiredMark />}
      </span>
      {children}
    </Label>
  );
}
