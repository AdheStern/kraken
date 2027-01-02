// src/features/sales-control/components/lines/grid-columns.ts
// Columnas de la grilla de líneas, en el orden en que se ven y en que se reparte un bloque pegado desde Excel.
// POR QUÉ: proveedor, tecnología, código y descripción abren la fila como en la plantilla PA-PR-03-RE-01; el área
// va después de la descripción y los precios a continuación, para verse sin desplazar. Modalidad y tipo quedan
// a la derecha, y el rango de activación (solo licencias) justo antes de las observaciones. BC (junto a la
// tecnología, como en el Excel), GROSS UP y RET DIMA (tras el costo total, como en el Excel), los seriales (tras las
// observaciones), el PO#, el N° de factura y el cobro (al final) son opcionales: se ocultan para no cargar la grilla y
// aparecen al marcarlos o cuando alguna línea ya los tiene.
import type { ItemType, SupplyMode } from "@/generated/prisma/enums";

export type GridColumn = {
  label: string;
  width: number;
  align?: "right";
  costOnly?: boolean;
  optional?: boolean;
};

export const COLUMNS = {
  index: { label: "#", width: 60 },
  supplier: { label: "Proveedor", width: 150 },
  technology: { label: "Tecnología", width: 140 },
  bc: { label: "BC", width: 112, optional: true },
  code: { label: "Código", width: 124 },
  description: { label: "Descripción", width: 248 },
  area: { label: "Área", width: 128 },
  unit: { label: "Unidad", width: 112 },
  quantity: { label: "Cant.", width: 76, align: "right" },
  unitCost: {
    label: "Costo unit.",
    width: 108,
    align: "right",
    costOnly: true,
  },
  factor: { label: "Factor", width: 104, align: "right", costOnly: true },
  unitSale: { label: "Venta unit.", width: 112, align: "right" },
  totalCost: {
    label: "Costo total",
    width: 112,
    align: "right",
    costOnly: true,
  },
  grossUp: {
    label: "GROSS UP",
    width: 112,
    align: "right",
    costOnly: true,
    optional: true,
  },
  retDima: {
    label: "RET DIMA",
    width: 112,
    align: "right",
    costOnly: true,
    optional: true,
  },
  totalSale: { label: "Venta total", width: 116, align: "right" },
  supplyMode: { label: "Modalidad", width: 148 },
  itemType: { label: "Tipo", width: 148 },
  activation: { label: "Rango de activación", width: 236 },
  notes: { label: "Observaciones", width: 200 },
  serials: { label: "Seriales", width: 180, optional: true },
  poNumber: { label: "PO#", width: 100, optional: true },
  invoiceNumber: { label: "N° factura", width: 120, optional: true },
  collected: { label: "Cobrado", width: 84, optional: true },
  actions: { label: "", width: 180 },
} as const satisfies Record<string, GridColumn>;

export type ColumnKey = keyof typeof COLUMNS;

export const COLUMN_KEYS = Object.keys(COLUMNS) as ColumnKey[];

export const OPTIONAL_COLUMN_KEYS = COLUMN_KEYS.filter(
  (key) => "optional" in COLUMNS[key],
);

export function visibleColumns(
  canSeeCosts: boolean,
  shownOptional: ReadonlySet<ColumnKey> = new Set(OPTIONAL_COLUMN_KEYS),
): ColumnKey[] {
  return COLUMN_KEYS.filter(
    (key) =>
      (canSeeCosts || !("costOnly" in COLUMNS[key])) &&
      (!("optional" in COLUMNS[key]) || shownOptional.has(key)),
  );
}

export const SUPPLY_MODE_OPTIONS: { id: SupplyMode; label: string }[] = [
  { id: "LOCAL", label: "Local" },
  { id: "IMPORTACION", label: "Importación" },
  { id: "STOCK_DIMA", label: "Stock DIMA" },
  { id: "SERVICIO_PROPIO", label: "Servicio propio" },
];

export const ITEM_TYPE_OPTIONS: { id: ItemType; label: string }[] = [
  { id: "HARDWARE", label: "Hardware" },
  { id: "INTANGIBLE", label: "Intangible" },
  { id: "SERVICIO", label: "Servicio" },
];
