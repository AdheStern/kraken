// src/features/sales-control/components/lines/cv-group-row.tsx
// Encabezado de un lote ("LOTE 1"): nombre editable, subtotal propio y acciones del lote, entre ellas aplicar un
// valor de una columna desplegable a sus ítems (AGENTS.md §2.1).
"use client";

import { Layers, ListChecks, StickyNote, Trash2 } from "lucide-react";
import { AddLinesButton } from "@/components/grid/add-lines-button";
import { Input } from "@/components/ui/input";
import { formatAmount } from "@/lib/format-amount";
import { ColumnFillPopover } from "./column-fill-popover";
import type { GridFill } from "./grid-header";
import type { SelectColumnKey } from "./select-columns";

type Props = {
  name: string;
  subtotalSaleUsd: string;
  lineCount: number;
  span: number;
  canEdit: boolean;
  onRename: (name: string) => void;
  onAddLine: (count: number) => void;
  onAddNote: () => void;
  onRemove: () => void;
  onApplyFactor: (factor: string) => void;
  fillColumns: SelectColumnKey[];
  fill?: GridFill;
};

const ACTION =
  "flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50";

export function CvGroupRow({
  name,
  subtotalSaleUsd,
  lineCount,
  span,
  canEdit,
  onRename,
  onAddLine,
  onAddNote,
  onRemove,
  onApplyFactor,
  fillColumns,
  fill,
}: Props) {
  return (
    <tr className="border-y bg-secondary/70">
      <td colSpan={span} className="px-2 py-1.5">
        {/* REGLA de la planilla: el nombre y las acciones del lote no se van con el scroll horizontal. */}
        <div className="sticky left-2 flex w-fit flex-wrap items-center gap-2">
          <Layers className="size-4 text-primary" aria-hidden="true" />
          <Input
            aria-label="Nombre del lote"
            value={name}
            disabled={!canEdit}
            onChange={(event) => onRename(event.target.value)}
            className="h-7 w-48 rounded-md border-transparent bg-transparent px-1.5 font-semibold hover:border-border focus-visible:bg-background dark:bg-transparent"
          />
          <span className="text-xs text-muted-foreground">
            {lineCount} {lineCount === 1 ? "línea" : "líneas"} · subtotal{" "}
            <span className="font-medium text-foreground tabular-nums">
              USD {formatAmount(subtotalSaleUsd)}
            </span>
          </span>
          {canEdit && (
            <div className="ml-auto flex items-center gap-0.5">
              <form
                className="mr-1 flex items-center gap-1"
                onSubmit={(event) => {
                  event.preventDefault();
                  const input = event.currentTarget.elements.namedItem(
                    "factor",
                  ) as HTMLInputElement;
                  onApplyFactor(input.value);
                }}
              >
                <Input
                  name="factor"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Factor"
                  aria-label={`Factor para ${name}`}
                  className="h-7 w-16 rounded-md px-1.5 text-right text-xs tabular-nums md:text-xs"
                />
                <button type="submit" className={ACTION}>
                  Aplicar
                </button>
              </form>
              {fill && fillColumns.length > 0 && (
                <ColumnFillPopover
                  columns={fillColumns}
                  options={fill.options}
                  scopeLabel={`las líneas de ${name}`}
                  ariaLabel={`Aplicar un valor a las líneas de ${name}`}
                  triggerClassName={ACTION}
                  onApply={fill.onFill}
                >
                  <ListChecks className="size-3.5" aria-hidden="true" /> Aplicar
                  al lote
                </ColumnFillPopover>
              )}
              <AddLinesButton
                variant="ghost"
                groupName={name}
                onAdd={onAddLine}
              />
              <button type="button" className={ACTION} onClick={onAddNote}>
                <StickyNote className="size-3.5" aria-hidden="true" /> Nota
              </button>
              <button
                type="button"
                className={`${ACTION} hover:text-destructive`}
                onClick={onRemove}
                title="Las líneas del lote quedan sin lote"
              >
                <Trash2 className="size-3.5" aria-hidden="true" /> Quitar lote
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}
