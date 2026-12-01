// src/components/forms/value-choices.tsx
// Atajo bajo un campo prellenado: si el contacto elegido tiene varios correos o teléfonos (listas, decisión
// 2026-12-01), un botón por cada uno los pone en el campo. El campo sigue siendo editable; sin alternativas no se ve.
"use client";

import { Button } from "@/components/ui/button";

type Props = {
  // Valores del contacto, el principal primero.
  values: readonly string[];
  current: string;
  onPick: (value: string) => void;
  disabled?: boolean;
};

export function ValueChoices({ values, current, onPick, disabled }: Props) {
  const others = values.filter((v) => v !== current.trim());
  if (values.length < 2 || others.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
      <span>Usar otro:</span>
      {others.map((value) => (
        <Button
          key={value}
          type="button"
          variant="outline"
          size="xs"
          disabled={disabled}
          onClick={() => onPick(value)}
        >
          {value}
        </Button>
      ))}
    </div>
  );
}
