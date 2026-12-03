// src/features/assets/components/required-field.tsx
// Etiqueta con «*» de obligatorio sobre un control de los diálogos de activos (AGENTS.md §5 «Campos obligatorios»).
import type { ReactNode } from "react";
import { RequiredMark } from "@/components/forms/required-mark";
import { Label } from "@/components/ui/label";

type Props = { id: string; label: string; children: ReactNode };

export function RequiredField({ id, label, children }: Props) {
  return (
    <div className="grid gap-1.5">
      <Label
        htmlFor={id}
        className="text-[13px] font-normal text-muted-foreground"
      >
        <span>
          {label}
          <RequiredMark />
        </span>
      </Label>
      {children}
    </div>
  );
}
