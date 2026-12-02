// src/components/grid/checkbox-cell.tsx
// Celda de casilla de las grillas tipo planilla (el «Cobrado» de las líneas del CV): centrada en la columna, con
// data-cell="fila:columna" para moverse con el teclado como en las demás celdas; Espacio la marca.
"use client";

import { Checkbox } from "@/components/ui/checkbox";

type Props = {
  row: number;
  col: number;
  label: string;
  checked: boolean;
  disabled?: boolean;
  title?: string;
  onCheckedChange: (checked: boolean) => void;
};

export function CheckboxCell({
  row,
  col,
  label,
  checked,
  disabled,
  title,
  onCheckedChange,
}: Props) {
  return (
    <div className="flex h-8 items-center justify-center" title={title}>
      <Checkbox
        data-cell={`${row}:${col}`}
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
      />
    </div>
  );
}
