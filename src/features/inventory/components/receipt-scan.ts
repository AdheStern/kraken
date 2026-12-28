// src/features/inventory/components/receipt-scan.ts
// Qué hace una lectura en el ingreso, como en la caja de un supermercado (AGENTS.md §2.8, decisión 2026-12-28): el
// código de un producto suma 1, el de uno con serial deja leyendo sus seriales y uno desconocido se crea. Puro.
import type { ReceiptDraftRow } from "@/domain/inventory/parse-receipt-rows";
import type { ReceiptProduct } from "../types";
import {
  appendSerial,
  EMPTY_ROW,
  sameCode,
  upsertReceiptRow,
} from "./receipt-draft";

type Item = { code: string; description: string; isSerialized: boolean };

export type ReceiptScan =
  | { kind: "rows"; rows: ReceiptDraftRow[]; message: string }
  | { kind: "reading"; code: string; message: string }
  | { kind: "new"; code: string }
  | { kind: "rejected"; message: string };

// POR QUÉ: un producto recién creado aún no está en el catálogo; su fila dice si lleva serial.
export function findReceiptItem(
  products: readonly ReceiptProduct[],
  rows: readonly ReceiptDraftRow[],
  code: string,
): Item | null {
  const upper = code.trim().toUpperCase();
  if (!upper) return null;
  const product = products.find((p) => p.code.toUpperCase() === upper);
  if (product) return product;
  const row = rows.find((r) => sameCode(r, code));
  return row ? { ...row, isSerialized: row.serials.trim() !== "" } : null;
}

// REGLA: un código conocido manda sobre el serial, así cambiar de producto es solo leer el siguiente.
export function applyReceiptScan(
  rows: readonly ReceiptDraftRow[],
  products: readonly ReceiptProduct[],
  readingCode: string | null,
  text: string,
): ReceiptScan {
  const value = text.trim();
  if (!value)
    return { kind: "rejected", message: "Escanea o escribe un código." };
  const item = findReceiptItem(products, rows, value);
  if (item?.isSerialized)
    return {
      kind: "reading",
      code: item.code,
      message: `${item.code} lleva serial: escanea el serial de cada unidad.`,
    };
  if (item) return addUnit(rows, item);
  const reading = readingCode
    ? findReceiptItem(products, rows, readingCode)
    : null;
  if (reading?.isSerialized) return addSerial(rows, reading, value);
  return { kind: "new", code: value };
}

function addUnit(rows: readonly ReceiptDraftRow[], item: Item): ReceiptScan {
  const row = rowOf(rows, item);
  const current = Number(row.quantity.trim().replace(",", ".") || "0");
  if (!Number.isFinite(current))
    return {
      kind: "rejected",
      message: `Corrige la cantidad de ${item.code} antes de seguir.`,
    };
  // POR QUÉ: la cantidad admite 2 decimales (metros); se redondea para no arrastrar restos de coma flotante.
  const quantity = String(Math.round((current + 1) * 100) / 100);
  return {
    kind: "rows",
    rows: upsertReceiptRow(rows, { ...row, quantity }),
    message: `${item.code} · ${quantity} en el ingreso`,
  };
}

function addSerial(
  rows: readonly ReceiptDraftRow[],
  item: Item,
  serial: string,
): ReceiptScan {
  // TRAMPA: la fila separa los seriales por espacios y comas; un texto con ellos entraría como varios.
  if (/[\s,;]/.test(serial))
    return { kind: "rejected", message: `«${serial}» no parece un serial.` };
  const row = rowOf(rows, item);
  const next = appendSerial(row.serials, serial);
  if (!next.added)
    return {
      kind: "rejected",
      message: `El serial ${serial} ya está en el ingreso.`,
    };
  const count = next.serials.split("\n").length;
  return {
    kind: "rows",
    rows: upsertReceiptRow(rows, {
      ...row,
      serials: next.serials,
      quantity: String(count),
    }),
    message: `${item.code} · serial ${serial} (${count})`,
  };
}

function rowOf(rows: readonly ReceiptDraftRow[], item: Item): ReceiptDraftRow {
  return (
    rows.find((r) => sameCode(r, item.code)) ?? {
      ...EMPTY_ROW,
      code: item.code,
      description: item.description,
    }
  );
}
