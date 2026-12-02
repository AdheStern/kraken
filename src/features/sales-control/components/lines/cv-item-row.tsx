// src/features/sales-control/components/lines/cv-item-row.tsx
// Fila de ítem de la grilla: arma las celdas descriptivas y de precio en el orden de las columnas visibles.
"use client";

import type { PriceLineResult } from "../../line-pricing";
import type { CvLineDraft } from "../../schemas/cv-lines-schema";
import type { CvGridOptions } from "../../types";
import { rowColorStyle } from "./excel-palette";
import type { ColumnKey } from "./grid-columns";
import { catalogCells } from "./item-catalog-cells";
import type { ItemCellContext, LineEditRights } from "./item-cell-context";
import { pricingCells } from "./item-pricing-cells";
import { RowColorPicker } from "./row-color-picker";
import {
  DetailButton,
  RowActions,
  RowNumber,
  STICKY_INDEX,
  SubItemButton,
} from "./row-parts";
import { isBlankLine } from "./use-cv-lines-state";

type Props = {
  line: CvLineDraft;
  row: number;
  label: string | null;
  isOrphan: boolean;
  result: PriceLineResult;
  columns: ColumnKey[];
  options: CvGridOptions;
  canEdit: boolean;
  rights: LineEditRights;
  onChange: (patch: Partial<CvLineDraft>) => void;
  onProductCode: (code: string) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
  color: string | null;
  canColor: boolean;
  onColor: (color: string | null) => void;
  detailState: "empty" | "filled" | "issues";
  onDetail: () => void;
};

export function CvItemRow({
  line,
  row,
  label,
  isOrphan,
  result,
  columns,
  options,
  canEdit,
  rights,
  onChange,
  onProductCode,
  onMove,
  onRemove,
  color,
  canColor,
  onColor,
  detailState,
  onDetail,
}: Props) {
  // POR QUÉ: una línea nueva sin tocar no se guarda (isBlankLine); marcarla en rojo solo confunde a quien agregó
  // varias de golpe y las va llenando.
  const isPending = isBlankLine(line);
  const context: ItemCellContext = {
    line,
    row,
    col: (key) => columns.indexOf(key),
    issue: (field) =>
      result.ok || isPending
        ? undefined
        : result.issues.find((i) => i.field === field)?.message,
    priced: result.ok ? result.value : null,
    disabled: !canEdit,
    postSaleDisabled: !canEdit && !rights.canEditPostSale,
    withholdingsDisabled: !canEdit && !rights.canEditWithholdings,
    activationDisabled:
      !canEdit && !rights.canEditPostSale && !rights.canEditActivation,
    marksDisabled: !canEdit && !rights.canEditLineMarks,
    // POR QUÉ: el cobro lo guarda updateCvBilling sobre líneas ya guardadas; una línea nueva se guarda antes.
    billingDisabled: !rights.canEditBilling || line.id === null,
    stockCostUsd:
      line.supplyMode === "STOCK_DIMA" && line.productId
        ? (options.stockCosts?.get(line.productId) ?? null)
        : null,
    onChange,
  };
  const cells = {
    index: (
      <RowNumber
        label={label}
        hasIssues={
          isOrphan || (!result.ok && !isPending) || detailState === "issues"
        }
        issueText={
          isOrphan
            ? "Un subítem necesita una línea principal antes, en el mismo lote"
            : undefined
        }
      />
    ),
    ...catalogCells(context, options, onProductCode),
    ...pricingCells(context),
    actions: (
      <div className="flex items-center justify-end">
        <DetailButton state={detailState} onClick={onDetail} />
        {canEdit && (
          <SubItemButton
            isSubItem={line.isSubItem}
            onToggle={() => onChange({ isSubItem: !line.isSubItem })}
          />
        )}
        {canColor && <RowColorPicker value={color} onChange={onColor} />}
        {canEdit && <RowActions onMove={onMove} onRemove={onRemove} />}
      </div>
    ),
  };

  return (
    <tr
      data-line-key={line.key}
      className="group/row border-b border-border/60 hover:bg-muted/40"
      style={rowColorStyle(color)}
    >
      {columns.map((key) =>
        key === "index" ? (
          <td
            key={key}
            className={`px-0.5 py-0.5 align-middle ${STICKY_INDEX}`}
            style={rowColorStyle(color)}
          >
            {cells[key]}
          </td>
        ) : (
          <td key={key} className="px-0.5 py-0.5 align-middle">
            {cells[key]}
          </td>
        ),
      )}
    </tr>
  );
}
